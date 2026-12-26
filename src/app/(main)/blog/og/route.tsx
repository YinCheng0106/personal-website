import { OgFrameBlog, getOgImageResponse } from "@/lib/og";

export const alt = "YinCheng 的部落格";

export async function GET() {
  const imageResponse = await getOgImageResponse();
  return imageResponse(
    <OgFrameBlog title="部落格" description="實作過程、測試與除錯紀錄" />,
  );
}
