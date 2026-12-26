import { pageMetadata } from "@/lib/page-metadata";
import { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllCategories, getPostsByCategory } from "@/lib/posts";
import { SectionTitle } from "@/components/app/sectionTitle";
import { BlobCard } from "@/components/app/blogCard";

type Props = {
  params: Promise<{ category: string }>;
};

export function generateStaticParams() {
  return getAllCategories().map((category) => ({ category: category.name }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const name = decodeURIComponent(category);

  return pageMetadata({
    path: `/blog/category/${encodeURIComponent(name)}`,
    title: `分類：${name}`,
    description: `所有「${name}」分類的文章`,
    image: "/blog/og",
    imageAlt: "YinCheng 部落格",
  });
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const name = decodeURIComponent(category);
  const posts = getPostsByCategory(name);

  if (posts.length === 0) {
    return notFound();
  }

  return (
    <div className="blog-page container mx-auto px-4 py-8">
      <SectionTitle
        as="h1"
        title={name}
        subtitle={`分類 · 共 ${posts.length} 篇文章`}
      />

      <div className="grid gap-6 md:grid-cols-2">
        {posts.map((post) => (
          <BlobCard key={post.slug} post={post} />
        ))}
      </div>
    </div>
  );
}
