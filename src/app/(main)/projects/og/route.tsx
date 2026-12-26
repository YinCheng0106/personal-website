import { OgFrameProject, getOgImageResponse } from "@/lib/og";

export const alt = "YinCheng 的專案集";

export async function GET() {
  const imageResponse = await getOgImageResponse();
  return imageResponse(
    <OgFrameProject title="專案" description="行動應用、網站與開發工具" />,
  );
}
