import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

const ALBUM_DIRECTORY = path.join(process.cwd(), "public", "anh-cuoi");
const FRAME_DIRECTORY = path.join(process.cwd(), "public", "images");
const ALBUM_PUBLIC_DIRECTORY = "/anh-cuoi";
const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]);

const FRAME_FILES = {
  heroImage: "couple-hero-main.jpg",
  coupleImage: "couple-announcement.jpg",
  thankYouImage: "couple-window.png",
} as const;

const QR_NAMES = new Set(["qr", "ma-qr", "qr-code"]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ImageFile = {
  name: string;
  normalizedBaseName: string;
  src: string;
};

function normalizeFileName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("vi")
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-");
}

function humanizeFileName(value: string, index: number): string {
  const rawBaseName = path.parse(value).name;
  if (rawBaseName.length > 48 || /^\d{10,}[_-]/.test(rawBaseName)) {
    return `Khoảnh khắc cưới ${String(index + 1).padStart(2, "0")}`;
  }
  const baseName = rawBaseName.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return baseName ? `Ảnh cưới ${baseName}` : "Ảnh cưới";
}

function findRole(files: ImageFile[], names: Set<string>): ImageFile | undefined {
  return files.find((file) => names.has(file.normalizedBaseName));
}

async function getFrameSource(fileName: string): Promise<string> {
  const publicPath = `/images/${encodeURIComponent(fileName)}`;
  try {
    const fileStats = await stat(path.join(FRAME_DIRECTORY, fileName));
    return `${publicPath}?v=${Math.trunc(fileStats.mtimeMs)}`;
  } catch {
    return publicPath;
  }
}

export async function GET() {
  try {
    await mkdir(ALBUM_DIRECTORY, { recursive: true });
    const directoryEntries = await readdir(ALBUM_DIRECTORY, { withFileTypes: true });
    const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
    const imageNames = directoryEntries
      .filter(
        (entry) =>
          entry.isFile() &&
          !entry.name.startsWith(".") &&
          SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLocaleLowerCase("en")),
      )
      .map((entry) => entry.name)
      .sort((left, right) => collator.compare(left, right));

    const files: ImageFile[] = await Promise.all(
      imageNames.map(async (name) => {
        const fileStats = await stat(path.join(ALBUM_DIRECTORY, name));
        const version = Math.trunc(fileStats.mtimeMs);
        return {
          name,
          normalizedBaseName: normalizeFileName(path.parse(name).name),
          src: `${ALBUM_PUBLIC_DIRECTORY}/${encodeURIComponent(name)}?v=${version}`,
        };
      }),
    );

    const [heroImage, coupleImage, thankYouImage] = await Promise.all(
      [FRAME_FILES.heroImage, FRAME_FILES.coupleImage, FRAME_FILES.thankYouImage].map(
        getFrameSource,
      ),
    );
    const qr = findRole(files, QR_NAMES);
    const galleryFiles = files.filter((file) => file !== qr);

    return NextResponse.json(
      {
        folder: "public/anh-cuoi",
        mainFolder: "public/images",
        count: galleryFiles.length,
        heroImage,
        coupleImage,
        thankYouImage,
        qrImage: qr?.src ?? "",
        gallery: galleryFiles.map((file, index) => ({
          id: `folder-${normalizeFileName(file.name)}`,
          src: file.src,
          alt: humanizeFileName(file.name, index),
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Không thể đọc thư mục ảnh cưới:", error);
    return NextResponse.json(
      { error: "Không thể đọc thư mục public/anh-cuoi." },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}

