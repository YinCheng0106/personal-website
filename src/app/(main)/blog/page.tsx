import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";

import { getAllPostsMeta } from "@/lib/posts";
import { SectionTitle } from "@/components/app/sectionTitle";
import { BlogList } from "@/components/app/blogList";

export const metadata = pageMetadata({
  path: "/blog",
  title: "部落格",
  description: "閱讀我最新的文章與分享",
  image: "/blog/og",
  imageAlt: "YinCheng 部落格",
});

export default function BlogPage() {
  const posts = getAllPostsMeta();

  return (
    <div className="blog-page container mx-auto px-4 py-8">
      <SectionTitle as="h1" title="部落格" subtitle="文章都在這" />

      <div className="mb-8 flex justify-center gap-4 text-sm">
        <Link href="/blog/category" className="link inline-flex min-h-6 items-center font-bold">
          分類
        </Link>
        <Link href="/blog/tag" className="link inline-flex min-h-6 items-center font-bold">
          標籤
        </Link>
      </div>

      {posts.length === 0 ? (
        <p className="text-muted-foreground justify-center text-center">
          文章努力產出中，敬請期待！
        </p>
      ) : (
        <BlogList posts={posts} />
      )}
    </div>
  );
}
