import { useLayoutEffect, useRef, type RefObject } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GalleryPhoto } from "@/lib/photos";
import { PhotoImage } from "./photo-image";
import styles from "./gallery.module.css";

type Props = {
  photos: GalleryPhoto[];
  index: number;
  opener: RefObject<HTMLAnchorElement | null>;
  onSelect: (index: number) => void;
  onClose: () => void;
};

export function PhotoLightbox({
  photos,
  index,
  opener,
  onSelect,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const photo = photos[index];
  const firstId = useRef(photo.id);
  const description = [
    photo.captureYear && `攝於 ${photo.captureYear} 年`,
    photo.publicationYear && `${photo.publicationYear} 年發表`,
    photo.location,
    photo.camera,
    photo.lens,
    photo.exposure,
  ]
    .filter(Boolean)
    .join(" · ");
  const many = photos.length > 1;
  function step(delta: number) {
    const next = index + delta;
    if (next < 0 || next >= photos.length) return;
    if (
      next === 0 ||
      next === photos.length - 1 ||
      document.activeElement?.hasAttribute("tabindex")
    )
      closeRef.current?.focus({ preventScroll: true });
    onSelect(next);
  }
  // The modal stays mounted across replacements. Only opening and closing
  // own the scroll lock and focus, never a change of the selected image.
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    const y = window.scrollY;
    const target =
      opener.current ??
      document.querySelector<HTMLElement>(`[data-photo="${firstId.current}"]`);
    const fallback = document.getElementById("photos-heading");
    root.style.overflow = "hidden";
    dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      root.style.overflow = overflow;
      opener.current = null;
      if (location.pathname !== "/photos") return;
      const link = target?.isConnected ? target : fallback;
      window.scrollTo({ top: y, behavior: "instant" });
      link?.focus({ preventScroll: true });
      const box = link?.getBoundingClientRect();
      if (box && (box.bottom < 110 || box.top > innerHeight - 10))
        link?.scrollIntoView({ block: "center", behavior: "instant" });
    };
  }, [opener]);

  return (
    <dialog
      aria-label="照片檢視器"
      className={styles.viewer}
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || (e.altKey && e.key !== "Tab")) return;
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
        if (e.key === "Tab") {
          const stops = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              "button:enabled,[tabindex='0']",
            ),
          );
          const end = stops.at(-1)!;
          if (e.shiftKey && document.activeElement === stops[0]) {
            e.preventDefault();
            end.focus();
          } else if (!e.shiftKey && document.activeElement === end) {
            e.preventDefault();
            stops[0].focus();
          }
        }
      }}
    >
      <div className="flex items-center justify-between pl-3 text-sm tabular-nums">
        <span aria-live="polite" aria-atomic="true">
          {index + 1} / {photos.length}
          <span className="sr-only">
            　{photo.alt} {photo.caption !== photo.alt && photo.caption}{" "}
            {description}
          </span>
        </span>
        <button
          ref={closeRef}
          type="button"
          aria-label="關閉照片"
          onClick={onClose}
        >
          <X aria-hidden />
        </button>
      </div>
      <div
        className={styles.stage}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onPointerDown={(e) => {
          gesture.current =
            e.pointerType === "touch" && e.isPrimary
              ? { x: e.clientX, y: e.clientY, id: e.pointerId }
              : null;
        }}
        onPointerCancel={() => {
          gesture.current = null;
        }}
        onPointerUp={(e) => {
          const start = gesture.current;
          gesture.current = null;
          if (
            !start ||
            start.id !== e.pointerId ||
            (window.visualViewport?.scale ?? 1) > 1
          )
            return;
          const dx = e.clientX - start.x,
            dy = e.clientY - start.y;
          if (Math.abs(dx) > 56 && Math.abs(dx) > 1.6 * Math.abs(dy))
            step(dx < 0 ? 1 : -1);
        }}
      >
        <PhotoImage
          key={photo.id}
          photo={photo}
          viewer
          sizes={`min(100vw - 24px, ${(100 * photo.width) / photo.height}dvh - ${(104 * photo.width) / photo.height}px)`}
        />
      </div>
      <div className="flex items-center justify-between gap-3 py-1">
        {many && (
          <button
            type="button"
            aria-label="上一張照片"
            disabled={index === 0}
            onClick={() => step(-1)}
          >
            <ChevronLeft aria-hidden />
          </button>
        )}
        <div
          key={photo.id}
          className={styles.caption}
          tabIndex={photo.caption || description ? 0 : undefined}
        >
          <p>{photo.caption}</p>
          <p>{description}</p>
        </div>
        {many && (
          <button
            type="button"
            aria-label="下一張照片"
            disabled={index === photos.length - 1}
            onClick={() => step(1)}
          >
            <ChevronRight aria-hidden />
          </button>
        )}
      </div>
    </dialog>
  );
}
