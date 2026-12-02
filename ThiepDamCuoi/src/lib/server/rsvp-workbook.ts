import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import ExcelJS from "exceljs";

import type { Attendance, RSVPEntry, RSVPInput, WeddingSide } from "@/lib/invitation";

const SHEET_NAME = "Khách mời";
const LEGACY_HEADERS = [
  "Thời gian gửi",
  "Họ và tên",
  "Thuộc bên",
  "Xác nhận tham dự",
  "Lời chúc",
  "Mã phản hồi",
] as const;
const HEADERS = [...LEGACY_HEADERS, "Màu trang phục"] as const;
const WORKBOOK_PATH =
  process.env.RSVP_XLSX_PATH ?? path.join(process.cwd(), "data", "danh-sach-khach.xlsx");

const SIDE_LABELS: Record<WeddingSide, string> = {
  bride: "Nhà gái",
  groom: "Nhà trai",
  both: "Cả hai bên",
};
const ATTENDANCE_LABELS: Record<Attendance, string> = {
  yes: "Sẽ tham dự",
  maybe: "Chưa chắc chắn",
  no: "Không thể tham dự",
};
const SIDE_VALUES = new Map(Object.entries(SIDE_LABELS).map(([key, value]) => [value, key as WeddingSide]));
const ATTENDANCE_VALUES = new Map(
  Object.entries(ATTENDANCE_LABELS).map(([key, value]) => [value, key as Attendance]),
);

type RsvpQueueGlobal = typeof globalThis & {
  __weddingRsvpWorkbookQueue?: Promise<unknown>;
};

export class RsvpWorkbookError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "RsvpWorkbookError";
  }
}

function runSerialized<T>(operation: () => Promise<T>): Promise<T> {
  const sharedGlobal = globalThis as RsvpQueueGlobal;
  const previous = sharedGlobal.__weddingRsvpWorkbookQueue ?? Promise.resolve();
  const current = previous.then(operation, operation);
  sharedGlobal.__weddingRsvpWorkbookQueue = current.then(
    () => undefined,
    () => undefined,
  );
  return current;
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  if ("text" in value && typeof value.text === "string") return value.text;
  if ("richText" in value && Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text).join("");
  }
  return String(value);
}

function fromExcelText(value: ExcelJS.CellValue): string {
  const text = cellText(value);
  return text.startsWith("'") && /^[=+\-@]/.test(text.slice(1)) ? text.slice(1) : text;
}

function toExcelText(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

function asIsoDate(value: ExcelJS.CellValue): string | null {
  const candidate = value instanceof Date ? value : new Date(cellText(value));
  return Number.isNaN(candidate.getTime()) ? null : candidate.toISOString();
}

async function readEntriesUnsafe(): Promise<RSVPEntry[]> {
  let bytes: Buffer;
  try {
    bytes = await readFile(/* turbopackIgnore: true */ WORKBOOK_PATH);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw mapFileError(error);
  }

  try {
    const workbook = new ExcelJS.Workbook();
    const workbookBytes = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    await workbook.xlsx.load(workbookBytes);
    const worksheet = workbook.getWorksheet(SHEET_NAME);
    if (!worksheet) {
      throw new RsvpWorkbookError(`File Excel thiếu trang tính “${SHEET_NAME}”.`, 409);
    }

    const headers = HEADERS.map((_, index) => cellText(worksheet.getRow(1).getCell(index + 1).value));
    if (LEGACY_HEADERS.some((header, index) => headers[index] !== header)) {
      throw new RsvpWorkbookError(
        "Cấu trúc file Excel đã bị thay đổi. Hãy khôi phục đúng hàng tiêu đề trước khi tiếp tục.",
        409,
      );
    }
    const hasAttireColorColumn = headers[6] === HEADERS[6];

    const entries: RSVPEntry[] = [];
    const ids = new Set<string>();
    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);
      if (!row.hasValues) continue;

      const createdAt = asIsoDate(row.getCell(1).value);
      const name = fromExcelText(row.getCell(2).value).trim();
      const side = SIDE_VALUES.get(cellText(row.getCell(3).value));
      const attendance = ATTENDANCE_VALUES.get(cellText(row.getCell(4).value));
      const message = fromExcelText(row.getCell(5).value);
      const id = cellText(row.getCell(6).value).trim();
      const attireColor = hasAttireColorColumn
        ? fromExcelText(row.getCell(7).value).trim()
        : "";

      if (!createdAt || !name || !side || !attendance || !id || ids.has(id)) {
        throw new RsvpWorkbookError(
          `Dữ liệu ở dòng ${rowNumber} của file Excel không hợp lệ.`,
          409,
        );
      }
      ids.add(id);
      entries.push({
        id,
        name,
        side,
        attendance,
        message,
        createdAt,
        attireColor: attireColor || undefined,
      });
    }

    return entries.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  } catch (error) {
    if (error instanceof RsvpWorkbookError) throw error;
    throw new RsvpWorkbookError("Không thể đọc file Excel danh sách khách.", 409);
  }
}

function createWorkbook(entries: RSVPEntry[]): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Thiệp cưới";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const worksheet = workbook.addWorksheet(SHEET_NAME, {
    views: [{ state: "frozen", ySplit: 1, activeCell: "A2" }],
    properties: { defaultRowHeight: 21 },
  });
  worksheet.columns = [
    { header: HEADERS[0], key: "createdAt", width: 20 },
    { header: HEADERS[1], key: "name", width: 28 },
    { header: HEADERS[2], key: "side", width: 16 },
    { header: HEADERS[3], key: "attendance", width: 22 },
    { header: HEADERS[4], key: "message", width: 52 },
    { header: HEADERS[5], key: "id", width: 39 },
    { header: HEADERS[6], key: "attireColor", width: 20 },
  ];
  worksheet.autoFilter = { from: "A1", to: "G1" };

  const header = worksheet.getRow(1);
  header.height = 28;
  header.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7B1822" } };
  header.alignment = { vertical: "middle", horizontal: "center" };

  entries.forEach((entry, index) => {
    const row = worksheet.addRow({
      createdAt: new Date(entry.createdAt),
      name: toExcelText(entry.name),
      side: SIDE_LABELS[entry.side],
      attendance: ATTENDANCE_LABELS[entry.attendance],
      message: toExcelText(entry.message),
      id: entry.id,
      attireColor: toExcelText(entry.attireColor ?? ""),
    });
    row.font = { name: "Arial", size: 10, color: { argb: "FF342A26" } };
    row.alignment = { vertical: "top", wrapText: true };
    row.height = 34;
    if (index % 2 === 1) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7F2" } };
    }
    row.getCell(1).numFmt = "dd/mm/yyyy hh:mm";
    row.getCell(3).alignment = { vertical: "top", horizontal: "center" };
    row.getCell(4).alignment = { vertical: "top", horizontal: "center", wrapText: true };
    row.getCell(7).alignment = { vertical: "top", horizontal: "center", wrapText: true };
  });

  worksheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE8DDD5" } },
      };
    });
  });
  return workbook;
}

function mapFileError(error: unknown): RsvpWorkbookError {
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === "EPERM" || code === "EACCES" || code === "EBUSY") {
    return new RsvpWorkbookError(
      "File Excel đang được mở hoặc bị khóa. Hãy đóng file rồi thử lại.",
      423,
    );
  }
  return new RsvpWorkbookError("Không thể ghi file Excel danh sách khách.", 500);
}

async function writeEntriesUnsafe(entries: RSVPEntry[]): Promise<void> {
  const directory = path.dirname(WORKBOOK_PATH);
  const temporaryPath = path.join(directory, `.${path.basename(WORKBOOK_PATH)}.${randomUUID()}.tmp`);
  try {
    await mkdir(directory, { recursive: true });
    const workbook = createWorkbook(entries);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    await writeFile(temporaryPath, buffer, { flag: "wx" });
    await rename(temporaryPath, WORKBOOK_PATH);
  } catch (error) {
    try {
      await unlink(temporaryPath);
    } catch {
      // The temporary file may not have been created, or rename already moved it.
    }
    if (error instanceof RsvpWorkbookError) throw error;
    throw mapFileError(error);
  }
}

export function getRsvpWorkbookPath(): string {
  return WORKBOOK_PATH;
}

export function listRsvps(): Promise<RSVPEntry[]> {
  return runSerialized(() => readEntriesUnsafe());
}

export function appendRsvp(input: RSVPInput): Promise<RSVPEntry> {
  return runSerialized(async () => {
    const entries = await readEntriesUnsafe();
    const entry: RSVPEntry = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    await writeEntriesUnsafe([entry, ...entries]);
    return entry;
  });
}

export function deleteRsvp(id: string): Promise<boolean> {
  return runSerialized(async () => {
    const entries = await readEntriesUnsafe();
    const remaining = entries.filter((entry) => entry.id !== id);
    if (remaining.length === entries.length) return false;
    await writeEntriesUnsafe(remaining);
    return true;
  });
}

