import { pageMetadata } from "@/lib/page-metadata";
import LinkContent from "./linkContent";

export const metadata = pageMetadata({
  path: "/link",
  title: "社群連結",
  description: "YinCheng 的 GitHub、Instagram、Threads 與 LinkedIn 連結。",
  image: "/og",
  imageAlt: "YinCheng",
});

export default function LinkPage() {
  return <LinkContent />;
}
