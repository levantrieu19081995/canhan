import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Dancing_Script, Playfair_Display } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { InvitationProvider } from "@/components/InvitationProvider";
import {
  getDefaultInvitation,
  getInvitationSiteFromHostname,
  GROOM_INVITATION_SITE,
} from "@/lib/invitation";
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

export async function generateMetadata(): Promise<Metadata> {
  const hostname = (await headers()).get("host") ?? "";
  const site = getInvitationSiteFromHostname(hostname);
  const isGroomSite = site === GROOM_INVITATION_SITE;
  const canonicalUrl = isGroomSite
    ? "https://xuantu-with-thuthao.lvtrieu.com/"
    : "https://thuthao-with-xuantu.lvtrieu.com/";
  const title = isGroomSite
    ? "💍 Xuân Tú & Thu Thảo | Ngày anh đón em"
    : "💍 Thu Thảo & Xuân Tú | Ngày em theo anh";
  const description = isGroomSite
    ? "Ngày anh nắm tay em về chung một mái nhà, viết tiếp câu chuyện yêu thương bằng hai chữ gia đình. Thân mời bạn đến chung vui cùng chúng mình!"
    : "Ngày em khoác lên mình chiếc váy cưới, cũng là ngày chúng mình bắt đầu một hành trình mới. Thân mời bạn đến chung vui cùng chúng mình!";
  const previewImage = new URL("/images/couple-hero-main.jpg", canonicalUrl);

  return {
    metadataBase: new URL(canonicalUrl),
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      url: canonicalUrl,
      siteName: "Thiệp cưới Xuân Tú & Thu Thảo",
      title,
      description,
      images: [
        {
          url: previewImage,
          width: 1024,
          height: 1536,
          alt: "Ảnh cưới Xuân Tú và Thu Thảo",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [previewImage],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#831b2e",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const hostname = (await headers()).get("host") ?? "";
  const site = getInvitationSiteFromHostname(hostname);
  const initialInvitation = getDefaultInvitation(site);

  return (
    <html
      lang="vi"
      className={`${sansFont.variable} ${serifFont.variable} ${scriptFont.variable}`}
    >
      <body>
        <InvitationProvider site={site} initialInvitation={initialInvitation}>
          {children}
        </InvitationProvider>
      </body>
    </html>
  );
}
