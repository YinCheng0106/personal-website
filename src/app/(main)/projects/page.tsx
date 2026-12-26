import { pageMetadata } from "@/lib/page-metadata";
import { projects } from "@/lib/projects";

import { SectionTitle } from "@/components/app/sectionTitle";
import { ProjectBlock } from "@/components/app/projectBlock";

export const metadata = pageMetadata({
  path: "/projects",
  title: "專案",
  description: "YinCheng 的作品集，收錄行動應用、開源協作、畢業專題和開發工具的設計取捨與程式碼。",
  image: "/projects/og",
  imageAlt: "YinCheng 專案",
});

export default function ProjectsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <SectionTitle as="h1" title="專案" subtitle="選一件作品，看看我負責的部分和實作取捨。" />
      {projects.length === 0 ? (
        <p className="text-muted-foreground justify-center text-center">
          目前沒有任何專案，請稍後再回來看看！
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {[...projects].sort((a, b) => a.title.localeCompare(b.title)).map((project) => (
            <ProjectBlock
              headingAs="h2"
              key={project.slug}
              type={project.presentation.type}
              logo={project.media?.logo}
              title={project.title}
              description={project.summary}
              link={`projects/${project.slug}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
