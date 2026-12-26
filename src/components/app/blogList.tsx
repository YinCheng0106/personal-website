"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import Fuse from "fuse.js/basic";
import { Icon } from "@iconify-icon/react";

import { BlobCard } from "@/components/app/blogCard";
import { Button } from "@/components/ui/button";
import type { PostMeta } from "@/lib/posts";

const PAGE_SIZE = 6;

interface Props {
  posts: PostMeta[];
}

export function BlogList({ posts }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState(false);

  // A visitor can edit the SSR input before React attaches its handlers.
  // Read the live value once on attachment, before the first controlled update.
  const attachInput = useCallback((node: HTMLInputElement | null) => {
    input.current = node;
    if (node) {
      setQuery(node.value);
      setReady(true);
    }
  }, []);

  const fuse = useMemo(
    () =>
      new Fuse(posts, {
        keys: ["title", "description", "tags", "category"],
        threshold: 0.4,
        ignoreLocation: true,
      }),
    [posts],
  );

  const results = useMemo(() => {
    const keyword = query.trim();
    return keyword ? fuse.search(keyword).map((result) => result.item) : posts;
  }, [query, fuse, posts]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = results.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function handleQueryChange(value: string) {
    setQuery(value);
    setPage(1);
  }

  function clearSearch() {
    handleQueryChange("");
    input.current?.focus();
  }

  return (
    <div>
      <div className="relative mx-auto mb-8 max-w-md">
        <Search
          size={16}
          aria-hidden="true"
          className="text-muted-foreground absolute top-1/2 left-3 -translate-y-1/2"
        />
        <input
          ref={attachInput}
          aria-describedby={ready ? undefined : "search-pending"}
          type="search"
          onKeyDown={(event) => {
            if (
              event.key === "Escape" &&
              query &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              clearSearch();
            }
          }}
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          placeholder="搜尋文章…"
          aria-label="搜尋文章"
          className="border-muted-foreground bg-background placeholder:text-muted-foreground w-full rounded-lg border py-2 pr-10 pl-10 text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {!ready && (
          <p
            id="search-pending"
            className="text-muted-foreground absolute top-full mt-1 text-xs"
          >
            JavaScript 載入後會自動搜尋。
          </p>
        )}
        {query && (
          <button
            type="button"
            aria-label="清除搜尋"
            onClick={clearSearch}
            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <p role="status" className="sr-only">
        {query.trim() ? `找到 ${results.length} 篇文章` : ""}
      </p>

      {results.length === 0 ? (
        <p className="text-muted-foreground text-center wrap-anywhere">
          找不到符合「{query}」的文章。
        </p>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {pageItems.map((post) => (
              <BlobCard key={post.slug} post={post} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-4">
              <Button
                variant="outline"
                size="sm"
                disabled={!ready || currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <Icon icon="mdi:chevron-left" />
                上一頁
              </Button>
              <span className="text-muted-foreground text-sm">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!ready || currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                下一頁
                <Icon icon="mdi:chevron-right" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
