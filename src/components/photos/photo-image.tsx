import { useHydrated } from "@/components/use-hydrated";
import { useState } from "react";
import type { GalleryPhoto } from "@/lib/photos";
import styles from "./gallery.module.css";

export function PhotoImage({
  photo,
  sizes,
  viewer = false,
  first = false,
}: {
  photo: GalleryPhoto;
  sizes: string;
  viewer?: boolean;
  first?: boolean;
}) {
  const hydrated = useHydrated();
  const [status, setStatus] = useState<
    "ready" | "failed" | "retry" | "unavailable"
  >("ready");
  const sources = photo.sources.filter(
    (s) => viewer || s.width <= 1600 || s === photo.sources[0],
  );
  const failed = status === "failed" || status === "unavailable";
  function reportFailure() {
    setStatus(status === "retry" ? "unavailable" : "failed");
  }
  const image = (
    // Pre-generated, content-addressed images never pass through the optimizer.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={status}
      alt={photo.alt}
      width={photo.width}
      height={photo.height}
      loading={viewer || first ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={first || viewer ? "high" : "auto"}
      sizes={sizes}
      srcSet={sources.map((s) => s.url + " " + s.width + "w").join(", ")}
      src={sources[0].url}
      onError={reportFailure}
      ref={(img) => {
        // A server-rendered image may have failed before React attached.
        if (img?.complete && !img.naturalWidth) reportFailure();
        if (status === "retry" && img) {
          const target = viewer
            ? img.closest("dialog")?.querySelector("button")
            : img.closest("a");
          target?.focus({ preventScroll: true });
        }
      }}
    />
  );
  if (failed)
    return (
      <div className={styles.error} role="status">
        <span className="sr-only">{photo.alt}</span>照片載入失敗
        {status === "failed" && (
          <button type="button" onClick={() => setStatus("retry")}>
            重試
          </button>
        )}
      </div>
    );
  return viewer ? (
    image
  ) : (
    <a
      href={hydrated ? "#p-" + photo.id : photo.sources.at(-1)!.url}
      data-photo={photo.id}
      aria-haspopup="dialog"
    >
      {image}
    </a>
  );
}
