import {
  appendRsvp as appendWorkbookRsvp,
  deleteRsvp as deleteWorkbookRsvp,
  listRsvps as listWorkbookRsvps,
  RsvpWorkbookError,
} from "@/lib/server/rsvp-workbook";
import type {
  Attendance,
  GuestInvitation,
  RSVPEntry,
  RSVPInput,
  WeddingSide,
} from "@/lib/invitation";

const DEMO_GUEST: GuestInvitation = {
  slug: "0901234567-nguyen-van-a",
  name: "Nguyễn Văn A",
  salutation: "Anh/Chị",
  side: "groom",
  invitationMessage: "Trân trọng kính mời Anh/Chị đến chung vui cùng gia đình chúng tôi.",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isSide(value: unknown): value is WeddingSide {
  return value === "bride" || value === "groom" || value === "both";
}

function isAttendance(value: unknown): value is Attendance {
  return value === "yes" || value === "maybe" || value === "no";
}

function googleConfig(): { url: string; secret: string } | null {
  const url = process.env.GOOGLE_SHEETS_WEB_APP_URL?.trim();
  const secret = process.env.GOOGLE_SHEETS_WEB_APP_SECRET?.trim();
  return url && secret ? { url, secret } : null;
}

async function readGoogleResponse(response: Response): Promise<Record<string, unknown>> {
  const payload: unknown = await response.json().catch(() => undefined);
  const body = asRecord(payload);
  if (!response.ok || !body) {
    throw new RsvpWorkbookError("Google Sheets không trả về dữ liệu hợp lệ.", 502);
  }
  if (typeof body.error === "string" && body.error) {
    throw new RsvpWorkbookError(body.error, 502);
  }
  return body;
}

async function googleGet(action: string, params: Record<string, string> = {}) {
  const config = googleConfig();
  if (!config) throw new RsvpWorkbookError("Google Sheets chưa được kết nối.", 503);
  const url = new URL(config.url);
  url.searchParams.set("action", action);
  url.searchParams.set("secret", config.secret);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
  return readGoogleResponse(response);
}

async function googlePost(body: Record<string, unknown>) {
  const config = googleConfig();
  if (!config) throw new RsvpWorkbookError("Google Sheets chưa được kết nối.", 503);
  const response = await fetch(config.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...body, secret: config.secret }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  return readGoogleResponse(response);
}

function parseGuest(value: unknown): GuestInvitation | null {
  const guest = asRecord(value);
  if (
    !guest ||
    typeof guest.slug !== "string" ||
    typeof guest.name !== "string" ||
    typeof guest.salutation !== "string" ||
    typeof guest.invitationMessage !== "string" ||
    !isSide(guest.side)
  ) {
    return null;
  }
  return {
    slug: guest.slug,
    name: guest.name,
    salutation: guest.salutation,
    side: guest.side,
    invitationMessage: guest.invitationMessage,
  };
}

function parseRsvp(value: unknown): RSVPEntry | null {
  const entry = asRecord(value);
  if (
    !entry ||
    typeof entry.id !== "string" ||
    typeof entry.name !== "string" ||
    typeof entry.message !== "string" ||
    typeof entry.createdAt !== "string" ||
    !isSide(entry.side) ||
    !isAttendance(entry.attendance)
  ) {
    return null;
  }
  return {
    id: entry.id,
    name: entry.name,
    side: entry.side,
    message: entry.message,
    attendance: entry.attendance,
    createdAt: entry.createdAt,
    guestSlug: typeof entry.guestSlug === "string" ? entry.guestSlug : undefined,
    phone: typeof entry.phone === "string" ? entry.phone : undefined,
    attireColor: typeof entry.attireColor === "string" ? entry.attireColor : undefined,
  };
}

export function isGoogleSheetsConfigured(): boolean {
  return googleConfig() !== null;
}

export async function getGuestBySlug(slug: string): Promise<GuestInvitation | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!googleConfig()) return normalizedSlug === DEMO_GUEST.slug ? DEMO_GUEST : null;
  const body = await googleGet("guest", { slug: normalizedSlug });
  return parseGuest(body.guest);
}

export async function listRsvps(): Promise<RSVPEntry[]> {
  if (!googleConfig()) return listWorkbookRsvps();
  const body = await googleGet("rsvps");
  if (!Array.isArray(body.rsvps)) {
    throw new RsvpWorkbookError("Danh sách phản hồi trên Google Sheets không hợp lệ.", 502);
  }
  return body.rsvps.flatMap((value) => {
    const entry = parseRsvp(value);
    return entry ? [entry] : [];
  });
}

export async function appendRsvp(input: RSVPInput): Promise<RSVPEntry> {
  if (!googleConfig()) return appendWorkbookRsvp(input);
  const body = await googlePost({ action: "rsvp", ...input });
  const entry = parseRsvp(body.rsvp);
  if (!entry) throw new RsvpWorkbookError("Phản hồi Google Sheets không hợp lệ.", 502);
  return entry;
}

export async function deleteRsvp(id: string): Promise<boolean> {
  if (!googleConfig()) return deleteWorkbookRsvp(id);
  const body = await googlePost({ action: "delete", id });
  return body.ok === true;
}
