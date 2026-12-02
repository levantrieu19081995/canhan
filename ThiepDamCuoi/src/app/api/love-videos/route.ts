import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

const VIDEO_DIRECTORY = path.join(process.cwd(), "public", "hanh-trinh-tinh-yeu");
const VIDEO_PUBLIC_DIRECTORY = "/hanh-trinh-tinh-yeu";
const SUPPORTED_EXTENSIONS = new Set([".mp4", ".webm", ".ogg", ".ogv", ".m4v", ".mov"]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeFileName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("vi")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function humanizeFileName(value: string, index: number): string {
  const baseName = path.parse(value).name.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!baseName || /^\d+$/.test(baseName)) {
    return `Hành trình tình yêu ${String(index + 1).padStart(2, "0")}`;
  }
  return baseName;
}

export async function GET() {
  try {
    await mkdir(VIDEO_DIRECTORY, { recursive: true });
    const entries = await readdir(VIDEO_DIRECTORY, { withFileTypes: true });
    const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
    const names = entries
      .filter(
        (entry) =>
          entry.isFile() &&
          !entry.name.startsWith(".") &&
          SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLocaleLowerCase("en")),
      )
      .map((entry) => entry.name)
      .sort((left, right) => collator.compare(left, right));

    const videos = await Promise.all(
      names.map(async (name, index) => {
        const fileStats = await stat(path.join(VIDEO_DIRECTORY, name));
        return {
          id: `love-video-${normalizeFileName(name) || index + 1}`,
          src: `${VIDEO_PUBLIC_DIRECTORY}/${encodeURIComponent(name)}?v=${Math.trunc(fileStats.mtimeMs)}`,
          title: humanizeFileName(name, index),
        };
      }),
    );

    return NextResponse.json(
      { folder: "public/hanh-trinh-tinh-yeu", count: videos.length, videos },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Không thể đọc thư mục video hành trình tình yêu:", error);
    return NextResponse.json(
      { error: "Không thể đọc thư mục public/hanh-trinh-tinh-yeu." },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
