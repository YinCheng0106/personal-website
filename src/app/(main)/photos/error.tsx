"use client";

import { ImageOff } from "lucide-react";

export default function PhotosError({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <ImageOff
        aria-hidden="true"
        className="text-muted-foreground size-10"
        strokeWidth={1.25}
      />
      <h1 className="mt-5 text-2xl font-semibold">圖庫暫時無法顯示</h1>
      <p
        role="alert"
        className="text-muted-foreground mt-2 text-sm leading-relaxed sm:text-base"
      >
        內容載入時發生問題，請稍後再試一次。
      </p>
      <button
        type="button"
        className="bg-primary text-primary-foreground focus-visible:outline-foreground mt-6 rounded-xl px-5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4"
        onClick={reset}
      >
        重新載入
      </button>
    </div>
  );
}
