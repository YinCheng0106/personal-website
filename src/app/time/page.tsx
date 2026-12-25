import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";
import { Midnight } from "./midnight";

const title = "迎向 2027 跨年倒數";
const description =
  "依照裝置當地時間，一起倒數至 2027 年元旦零時，迎接新年的煙火與祝福。";
const url = new URL("/time", siteConfig.url);
const images = [{ url: "/og", width: 1200, height: 630, alt: siteConfig.name }];

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    title,
    description,
    url,
    images,
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    type: "website",
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function TimePage() {
  return (
    <main>
      <Midnight />
    </main>
  );
}
