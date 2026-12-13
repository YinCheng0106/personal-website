import { Hero } from "@/components/app/hero";
import { ProjectSection } from "@/components/app/projectSection";

// Keep ISR active even if a GitHub cooldown skips every fetch.
export const revalidate = 300;

export default function Home() {
  return (
    <div>
      <Hero />
      <ProjectSection />
    </div>
  );
}
