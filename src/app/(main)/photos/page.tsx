import { notFound } from "next/navigation";
import { notoSerifTC } from "@/app/fonts";
import { PhotoGallery } from "@/components/photos/photo-gallery";
import {
  collection,
  mode,
  showPhotos,
  discoverable,
} from "@/lib/photo-collection";
import { samples } from "@/lib/photo-samples";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site";
import { rights } from "@/lib/photos";

export const metadata = {
  ...pageMetadata({
    path: "/photos",
    title: "攝影",
    description:
      "YinCheng 的攝影作品集。依原始構圖瀏覽照片，點開單張查看大圖與說明。",
    image: "/og",
    imageAlt: siteConfig.title,
  }),
  ...(!discoverable && { robots: { index: false, follow: false } }),
};

export default function PhotosPage() {
  if (!showPhotos) notFound();
  const photos = discoverable ? collection : samples();
  return (
    <section className="photos-page" aria-labelledby="photos-heading">
      <div className="mb-5 flex items-baseline justify-between gap-2 md:mb-6">
        <h1
          id="photos-heading"
          tabIndex={-1}
          className={`${notoSerifTC.className} text-3xl font-bold tracking-tight md:text-4xl`}
        >
          攝影
        </h1>
        <p className="text-muted-foreground text-sm">
          {mode !== "off" && "合成示意"}
          {photos.length > 0 &&
            `${discoverable ? "" : " · "}${photos.length} 張`}
        </p>
      </div>
      <PhotoGallery photos={photos} />
      <p className="text-muted-foreground mt-8 text-sm">
        {discoverable ? rights : "以上為程式生成的示意圖，非站主攝影作品。"}
      </p>
    </section>
  );
}
