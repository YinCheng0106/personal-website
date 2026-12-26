import { OgFrameProject, getOgImageResponse } from "@/lib/og";
import { getProjectBySlug } from "@/lib/projects";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    return new Response("Not Found", { status: 404 });
  }

  const imageResponse = await getOgImageResponse();
  return imageResponse(
    <OgFrameProject
      slug={project.slug}
      title={project.title}
      description={project.summary}
    />,
  );
}
