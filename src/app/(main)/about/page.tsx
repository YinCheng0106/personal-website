import { pageMetadata } from "@/lib/page-metadata";
import { AboutContent } from "./aboutContent";

export const metadata = pageMetadata({
  path: "/about",
  title: "關於我",
  description: "認識 YinCheng，了解我的技能與聯絡方式",
  image: "/about/og",
  imageAlt: "關於 YinCheng",
});

export default function AboutPage() {
  return <AboutContent />;
}
