import { getRedis } from "@/lib/redis";
import { createViewHandler } from "@/lib/view-counter";

const handle = createViewHandler(getRedis);

async function views(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  return handle(request, (await params).slug);
}

export { views as GET, views as POST };
