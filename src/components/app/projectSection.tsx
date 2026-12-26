import { ProjectCard } from "@/components/app/projectCard";
import { projects } from "@/lib/projects";
import { getProjectGitHubSummaries } from "@/lib/github";
import { SectionTitle } from "@/components/app/sectionTitle";

export async function ProjectSection() {
  const featured = projects.filter((project) => project.presentation.featured);
  const summaries = await getProjectGitHubSummaries(featured);
  const featuredProjects = featured.map(
    ({ slug, title, summary, presentation }, index) => {
      const { featured, language } = presentation;
      return {
        project: { slug, title, summary, featured, language },
        stats: summaries[index].data,
      };
    },
  );

  return (
    <section className="px-4 py-40 select-none">
      <div id="projects" className="mx-auto max-w-6xl">
        <SectionTitle title="精選專案" subtitle="從開源協作、畢業專題到個人工具" />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {featuredProjects.map(({ project, stats }) => (
            <ProjectCard key={project.slug} project={project} stats={stats} />
          ))}
        </div>

        {featuredProjects.length === 0 && (
          <p className="text-muted-foreground text-center">暫無精選專案</p>
        )}
      </div>
    </section>
  );
}
