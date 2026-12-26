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

  const titleSize =
    post.title.length > 18 ? 60 : post.title.length > 12 ? 70 : 92;

  const imageResponse = await getOgImageResponse();
  return imageResponse(
    <OgFrameBlog
      url={`yincheng.app/blog/${slug}`}
      title={post.title}
      description={post.description}
      date={post.formatDate}
      readingTime={post.readingTime}
      titleSize={titleSize}
    />,
  );
}
