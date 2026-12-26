import { samples } from "@/lib/photo-samples";
import { drawStudy } from "./study";

export const dynamic = "force-static";
export const dynamicParams = false;
const files = samples().flatMap((photo) =>
  photo.sources.map(({ width, url }) => ({
    file: url.split("/").at(-1),
    width,
    height: Math.round((width * photo.height) / photo.width),
    index: photo.order,
  })),
);

export function generateStaticParams() {
  return files.map(({ file }) => ({ file }));
}

export async function GET(
  _: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const entry = files.find((item) => item.file === file);
  if (!entry) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await drawStudy(entry)), {
    headers: {
      "Content-Type": "image/webp",
      "X-Robots-Tag": "noindex",
    },
  });
}
