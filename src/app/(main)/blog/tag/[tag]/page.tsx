import { pageMetadata } from "@/lib/page-metadata";
import { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllTags, getPostsByTag } from "@/lib/posts";
import { SectionTitle } from "@/components/app/sectionTitle";
import { BlobCard } from "@/components/app/blogCard";

type Props = {
  params: Promise<{ tag: string }>;
};

export function generateStaticParams() {
  return getAllTags().map((tag) => ({ tag: tag.name }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params;
  const name = decodeURIComponent(tag);

  return pageMetadata({
    path: `/blog/tag/${encodeURIComponent(name)}`,
    title: `標籤：${name}`,
    description: `所有標記「${name}」的文章`,
    image: "/blog/og",
    imageAlt: "YinCheng 部落格",
  });
}

export default async function TagPage({ params }: Props) {
  const { tag } = await params;
  const name = decodeURIComponent(tag);
  const posts = getPostsByTag(name);

  if (posts.length === 0) {
    return notFound();
  }

  return (
    <div className="blog-page container mx-auto px-4 py-8">
      <SectionTitle
        as="h1"
        title={name}
        subtitle={`標籤 · 共 ${posts.length} 篇文章`}
      />

      <div className="grid gap-6 md:grid-cols-2">
        {posts.map((post) => (
          <BlobCard key={post.slug} post={post} />
        ))}
      </div>
    </div>
  );
}
