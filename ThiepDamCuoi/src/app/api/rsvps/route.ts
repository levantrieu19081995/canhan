import { NextRequest, NextResponse } from "next/server";

import type { Attendance, RSVPInput, WeddingSide } from "@/lib/invitation";
import {
  appendRsvp,
  deleteRsvp,
  listRsvps,
} from "@/lib/server/guest-rsvp-store";
import { RsvpWorkbookError } from "@/lib/server/rsvp-workbook";

const MAX_REQUEST_BYTES = 16 * 1024;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSide(value: unknown): value is WeddingSide {
  return value === "bride" || value === "groom" || value === "both";
}

function isAttendance(value: unknown): value is Attendance {
  return value === "yes" || value === "maybe" || value === "no";
}

function validateInput(value: unknown): RSVPInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RsvpWorkbookError("Dữ liệu gửi lên không hợp lệ.", 400);
  }
  const input = value as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const guestSlug = typeof input.guestSlug === "string" ? input.guestSlug.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const attireColor = typeof input.attireColor === "string" ? input.attireColor.trim() : "";

  if (name.length < 2 || name.length > 100) {
    throw new RsvpWorkbookError("Họ tên phải có từ 2 đến 100 ký tự.", 400);
  }
  if (message.length > 1000) {
    throw new RsvpWorkbookError("Lời chúc không được dài quá 1.000 ký tự.", 400);
  }
  if (guestSlug && (!/^[a-z0-9-]+$/.test(guestSlug) || guestSlug.length > 160)) {
    throw new RsvpWorkbookError("Đường dẫn khách mời không hợp lệ.", 400);
  }
  if (phone.length > 30) {
    throw new RsvpWorkbookError("Số điện thoại không hợp lệ.", 400);
  }
  if (attireColor.length > 80) {
    throw new RsvpWorkbookError("Tên màu trang phục không hợp lệ.", 400);
  }
  if (!isSide(input.side) || !isAttendance(input.attendance)) {
    throw new RsvpWorkbookError("Thông tin phía khách hoặc xác nhận tham dự không hợp lệ.", 400);
  }

  return {
    name,
    message,
    side: input.side,
    attendance: input.attendance,
    guestSlug: guestSlug || undefined,
    phone: phone || undefined,
    attireColor: attireColor || undefined,
  };
}

function errorResponse(error: unknown) {
  if (error instanceof RsvpWorkbookError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("Lỗi xử lý RSVP:", error);
  return NextResponse.json({ error: "Không thể cập nhật danh sách khách lúc này." }, { status: 500 });
}

export async function GET() {
  try {
    const rsvps = await listRsvps();
    return NextResponse.json(
      { rsvps },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      throw new RsvpWorkbookError("Dữ liệu gửi lên quá lớn.", 413);
    }
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
      throw new RsvpWorkbookError("Dữ liệu gửi lên quá lớn.", 413);
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      throw new RsvpWorkbookError("Dữ liệu JSON không hợp lệ.", 400);
    }
    const rsvp = await appendRsvp(validateInput(body));
    return NextResponse.json({ rsvp }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
    if (!id || id.length > 100) {
      throw new RsvpWorkbookError("Mã phản hồi không hợp lệ.", 400);
    }
    const removed = await deleteRsvp(id);
    if (!removed) {
      return NextResponse.json({ error: "Không tìm thấy phản hồi này." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

