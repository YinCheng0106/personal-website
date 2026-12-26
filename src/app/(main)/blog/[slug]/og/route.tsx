import { OgFrameBlog, getOgImageResponse } from "@/lib/og";
import { getAllPostsMeta, getPostBySlug } from "@/lib/posts";

export const dynamicParams = false;
export const dynamic = "force-static";

export function generateStaticParams() {
  return getAllPostsMeta().map(({ slug }) => ({ slug }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) {
    return new Response("Not Found", { status: 404 });
  }

  const imageResponse = await getOgImageResponse();
  return imageResponse(
    <OgFrameBlog
      title={
        post.slug === "first-post"
          ? post.title.replace(" MDX ", "\nMDX ")
          : post.title
      }
      description={
        post.slug === "first-post"
          ? "用 Next.js 讀取文章、驗證欄位與產生目錄"
          : post.description
      }
      date={post.formatDate}
      readingTime={post.readingTime}
    />,
  );
}
