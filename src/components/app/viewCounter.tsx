"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify-icon/react";
import { loadViews } from "./viewCounterRequest";

interface Props {
  slug: string;
}

export function ViewCounter({ slug }: Props) {
  return <ArticleViews key={slug} slug={slug} />;
}

function ArticleViews({ slug }: Props) {
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    loadViews(slug).then((count) => {
      if (active) setViews(count);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  if (views === null) return null;

  return (
    <div className="flex items-center gap-1">
      <Icon icon="mdi:eye-outline" />
      {views} 次瀏覽
    </div>
  );
}
