import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site";
import { Midnight } from "./midnight";

export const metadata = pageMetadata({
  path: "/time",
  title: "迎向 2027 跨年倒數",
  description:
    "依照裝置當地時間，一起倒數至 2027 年元旦零時，迎接新年的煙火與祝福。",
  image: "/og",
  imageAlt: siteConfig.name,
});

export default function TimePage() {
  return (
    <main>
      <Midnight />
    </main>
  );
}
