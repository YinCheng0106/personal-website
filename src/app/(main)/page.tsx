import { JsonLd } from "@/components/app/jsonLd";
import { website } from "@/lib/structured-data";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site";
import { QuietTerrain } from "@/components/app/quietTerrain";
import { Hero } from "@/components/app/hero";
import { ProjectSection } from "@/components/app/projectSection";

export const metadata = pageMetadata({
  path: "/",
  title: siteConfig.title,
  description: siteConfig.description,
  image: "/og",
});

// Keep ISR active even if a GitHub cooldown skips every fetch.
export const revalidate = 300;

export default function Home() {
  return (
    <div>
      <JsonLd data={website} />
      <QuietTerrain />
      <Hero />
      <ProjectSection />
    </div>
  );
}
