import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Dancing_Script, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { InvitationProvider } from "@/components/InvitationProvider";
import "./globals.css";

const sansFont = Be_Vietnam_Pro({
  weight: ["400", "500", "600", "700"],
  subsets: ["vietnamese"],
  display: "swap",
  variable: "--font-vietnamese-sans",
  fallback: ["Segoe UI", "Arial"],
});

const serifFont = Playfair_Display({
  subsets: ["vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-vietnamese-serif",
  fallback: ["Georgia", "Times New Roman"],
});

const scriptFont = Dancing_Script({
  subsets: ["vietnamese"],
  display: "swap",
  variable: "--font-vietnamese-script",
  fallback: ["Segoe Script", "cursive"],
});

export const metadata: Metadata = {
  title: "Thiệp cưới | Xuân Tú & Thu Thảo",
  description: "Thiệp mời cưới điện tử với trang quản lý nội dung và hình ảnh.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#831b2e",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="vi"
      className={`${sansFont.variable} ${serifFont.variable} ${scriptFont.variable}`}
    >
      <body>
        <InvitationProvider>{children}</InvitationProvider>
      </body>
    </html>
  );
}
