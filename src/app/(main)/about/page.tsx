import { JsonLd } from "@/components/app/jsonLd";
import { profile } from "@/lib/structured-data";
import { pageMetadata } from "@/lib/page-metadata";
import { AboutContent } from "./aboutContent";

export const metadata = pageMetadata({
  path: "/about",
  title: "關於我",
  description: "從網頁前端到 iOS 原生開發，認識 YinCheng 的開源協作、團隊專題與聯絡方式。",
  image: "/about/og",
  imageAlt: "關於 YinCheng",
});

export default function AboutPage() {
  return (
    <>
      <JsonLd data={profile} />
      <AboutContent />
    </>
  );
}
