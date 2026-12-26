"use client";

import { useRef, useSyncExternalStore, type CSSProperties } from "react";
import type { GalleryPhoto } from "@/lib/photos";
import { layout } from "@/lib/photo-layout";
import { PhotoImage } from "./photo-image";
import styles from "./gallery.module.css";
import { PhotoLightbox } from "./photo-lightbox";

const changed = "photochange";
function subscribe(notify: () => void) {
  const events = ["popstate", "hashchange", changed, "pageshow"];
  for (const event of events) window.addEventListener(event, notify);
  return () => {
    for (const event of events) window.removeEventListener(event, notify);
  };
}
function update(hash: string, push: boolean) {
  // A fragment does not change the router tree. Retain it (and other
  // consumers' state) even on close to avoid a deferred route restoration
  // overwriting a newer hashchange.
  const entry = { ...history.state };
  if (push) entry.photoViewer = true;
  if (!hash) delete entry.photoViewer;
  history[push ? "pushState" : "replaceState"](
    entry,
    "",
    location.pathname + location.search + hash,
  );
  window.dispatchEvent(new Event(changed));
}

export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  );
  const index = photos.findIndex((p) => hash === "#p-" + p.id);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const tablet = layout(photos, false),
    desktop = layout(photos, true);
  function dismiss() {
    if (history.state?.photoViewer === true) history.back();
    else update("", false);
  }
  return (
    <>
      {index < 0 && hash.startsWith("#p-") && (
        <p role="status" className="mb-4">
          這張照片未開放，仍可瀏覽其他照片。
        </p>
      )}
      {!photos.length ? (
        <p role="status">還沒有公開照片。</p>
      ) : (
        <div
          className={styles.gallery}
          onClick={(event) => {
            const a = (event.target as Element).closest<HTMLAnchorElement>(
              "a[data-photo]",
            );
            if (
              !a ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.altKey ||
              event.shiftKey
            )
              return;
            event.preventDefault();
            opener.current = a;
            update("#p-" + a.dataset.photo, true);
          }}
        >
          {photos.map((photo, i) => {
            const t = tablet[i],
              d = desktop[i],
              r = photo.width / photo.height;
            const mobile =
              r < 0.5
                ? `min(${photo.width}px, ${80 * r}svh)`
                : `${photo.width}px`;
            return (
              <div
                key={photo.id}
                className={styles.cell}
                style={
                  {
                    "--native": mobile,
                    "--aspect": r,
                    "--tr": t.row,
                    "--tw": t.width,
                    "--tx": t.left,
                    "--dr": d.row,
                    "--dw": d.width,
                    "--dx": d.left,
                    ...(r < 0.5 ? { justifySelf: "center" } : {}),
                  } as CSSProperties
                }
              >
                <PhotoImage
                  photo={photo}
                  first={i === 0}
                  sizes={`(min-width: 1024px) ${d.sizes}, (min-width: 768px) ${t.sizes}, min(100vw - 32px, ${mobile})`}
                />
              </div>
            );
          })}
        </div>
      )}
      {index >= 0 && (
        <PhotoLightbox
          photos={photos}
          index={index}
          opener={opener}
          onClose={dismiss}
          onSelect={(target) => update("#p-" + photos[target].id, false)}
        />
      )}
    </>
  );
}
