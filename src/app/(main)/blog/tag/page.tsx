import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";

import { getAllTags } from "@/lib/posts";
import { SectionTitle } from "@/components/app/sectionTitle";
import { Badge } from "@/components/ui/badge";

export const metadata = pageMetadata({
  path: "/blog/tag",
  title: "標籤",
  description: "依標籤瀏覽我的文章",
  image: "/blog/og",
  imageAlt: "YinCheng 部落格",
});

export default function TagsPage() {
  const tags = getAllTags();

  return (
    <div className="blog-page container mx-auto px-4 py-8">
      <SectionTitle as="h1" title="標籤" subtitle={`共 ${tags.length} 個標籤`} />

      {tags.length === 0 ? (
        <p className="text-muted-foreground justify-center text-center">
          目前沒有任何標籤。
        </p>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-2">
          {tags.map((tag) => (
            <Badge
              key={tag.name}
              asChild
              variant="secondary"
              className="min-h-6 min-w-9 hover:underline"
            >
              <Link href={`/blog/tag/${encodeURIComponent(tag.name)}`}>
                {tag.name}
                <span className="text-secondary-foreground/75 ml-1">{tag.count}</span>
              </Link>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
