import { getAllPostsMeta } from "@/lib/posts";
import { JsonLd } from "@/components/app/jsonLd";
import { projectWork } from "@/lib/structured-data";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@iconify-icon/react";
import { formatDistance } from "date-fns";
import { zhTW } from "date-fns/locale";

import { typeIcon } from "@/lib/project-icons";
import { getProjectGitHubDetails } from "@/lib/github";
import {
  getProjectBySlug,
  getProjectRobotsMetadata,
} from "@/lib/projects";

import { Badge } from "@/components/ui/badge";
import { LanguageStatsBar } from "@/components/app/langStatsBar";
import GitHubReadmeView from "@/components/app/githubReadme";
import { getPublicCaseStudy } from "@/lib/case-studies";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const project = getProjectBySlug(slug);

  if (!project) {
    return {
      title: "專案不存在",
      description: "找不到您所尋找的專案。",
      robots: { index: false, follow: false },
    };
  }

  return {
    ...pageMetadata({
      path: `/projects/${project.slug}`,
      title: project.title,
      description: project.summary,
      image: `/projects/${project.slug}/og`,
    }),
    robots: getProjectRobotsMetadata(project),
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;

  const project = getProjectBySlug(slug);

  if (!project) {
    return notFound();
  }

  const [{ data: githubStats }, caseStudy] = await Promise.all([
    getProjectGitHubDetails(project),
    getPublicCaseStudy(project.id),
  ]);

  const [primaryEvidence, ...moreEvidence] = project.contributionEvidence ?? [];

  return (
    <div className="project-detail container mx-auto px-4 py-8">
      {project.publicationStatus === "published" && (
        <JsonLd data={projectWork(project)} />
      )}
      <header className="grid grid-cols-1 md:flex items-center justify-between border-b pb-4">
        {/* Project title and slug */}
        <div className="flex min-w-0 items-center gap-4">
          <Icon
            icon={typeIcon[project.presentation.type] || "iconoir:repository"}
            width={48}
            height={48}
          />
          <div className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
            <h1 className="text-3xl font-bold">{project.title}</h1>
            {
              project.slug !== project.title
                ? <p className="text-muted-foreground">{project.slug}</p>
                : null
            }
          </div>
        </div>

        <div className="min-w-0 flex flex-col md:items-end mt-2 md:mt-0">
          {/* GitHub Stats */}
          <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-2 md:flex-col md:items-end">
            <div className="flex flex-wrap items-center gap-4">
              {githubStats?.stars !== undefined && (
                <div className="text-muted-foreground flex items-center gap-1">
                  <Icon icon="mdi:star-outline" aria-hidden="true" />
                  <span className="sr-only">Stars </span>
                  {githubStats.stars}
                </div>
              )}
              {githubStats?.forks !== undefined && (
                <div className="text-muted-foreground flex items-center gap-1">
                  <Icon icon="mdi:source-fork" aria-hidden="true" />
                  <span className="sr-only">Forks </span>
                  {githubStats.forks}
                </div>
              )}
              {githubStats?.watchers !== undefined && (
                <div className="text-muted-foreground flex items-center gap-1">
                  <Icon icon="mdi:eye-outline" aria-hidden="true" />
                  <span className="sr-only">Watchers </span>
                  {githubStats.watchers}
                </div>
              )}
            </div>
            {/* GitHub License */}
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 md:justify-end">
              {project.repositories?.map((repository) => (
                <Link
                  key={repository.repository}
                  href={`https://github.com/${repository.repository}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link flex min-w-0 max-w-full items-center gap-1"
                >
                  <Icon icon="ri:github-line" className="shrink-0" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {project.repositories?.length === 1
                      ? `在 GitHub 查看 ${project.title}`
                      : repository.repository}
                  </span>
                  {repository.isPrimary && (
                    <span className="text-muted-foreground shrink-0 text-xs">主要</span>
                  )}
                </Link>
              ))}
              {githubStats?.license && (
                <div className="text-muted-foreground flex min-w-0 max-w-full items-center gap-1">
                  <Link
                    href={
                      `https://choosealicense.com/licenses/${githubStats.license.key}` ||
                      "#"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link flex min-w-0 items-center gap-1"
                  >
                    <Icon icon="mdi:scale-balance" className="shrink-0" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {githubStats.license.spdx_id}
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {githubStats?.homepage && (
            <Link
              href={githubStats.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="link flex items-center gap-1 "
            >
              <Icon icon="mdi:web" />
              <span className="line-clamp-1">
                {githubStats.homepage.replace(/^https?:\/\//, "")}
              </span>
            </Link>
          )}
        </div>
      </header>

      <section className="mt-6 max-w-3xl space-y-3 leading-7" aria-label="專案簡介">
        {project.overview && (
          <p className="text-muted-foreground text-sm">{project.overview.status}</p>
        )}
        <p className="text-lg font-medium">{project.summary}</p>
        {project.overview && <p>{project.overview.decision}</p>}
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {caseStudy && (
            <Link href={caseStudy.href} className="link underline underline-offset-4">
              閱讀 {project.title} 開發紀錄
            </Link>
          )}
          {project.slug === "personal-website" && getAllPostsMeta().some((post) => post.slug === "first-post") && (
            <Link href="/blog/first-post" className="link underline underline-offset-4">
              閱讀本站的 MDX 部落格實作
            </Link>
          )}
          {primaryEvidence && (
            <a href={primaryEvidence.href} className="link underline underline-offset-4">
              {primaryEvidence.label}
            </a>
          )}
        </div>
        {moreEvidence.length > 0 && (
          <details>
            <summary className="cursor-pointer font-medium focus-visible:outline-2 focus-visible:outline-offset-2">
              更多 {project.title} 實作與版本紀錄
            </summary>
            <ul className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {moreEvidence.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className="link inline-block underline underline-offset-4">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <div className="mt-8 grid w-full gap-8 md:grid-cols-4">
        <div className="min-w-0 md:col-span-3">
          <div className="prose dark:prose-invert prose-pre:bg-accent prose-pre:text-accent-foreground prose-code:before:content-none prose-code:after:content-none max-w-none [&_:not(pre)>code]:[overflow-wrap:anywhere]">
            {project.repositories?.length ? (
              <GitHubReadmeView readme={githubStats?.readme} />
            ) : (
              <p className="text-muted-foreground">
                此專案尚未提供公開儲存庫或 README。
              </p>
            )}
          </div>
        </div>
        <div className="divide-accent mb-auto grid min-w-0 grid-cols-1 divide-y md:col-span-1">
          <div className="flex flex-col gap-2 py-4">
            <h2 className="text-lg font-semibold">主題</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {githubStats?.topics?.length ? (
                githubStats.topics.map((topic: string) => (
                  <Badge key={topic} variant="outline" className="px-2 hover:bg-accent transition-colors">
                    {topic}
                  </Badge>
                ))
              ) : (
                <p className="text-muted-foreground">無類別標籤</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 py-4">
            <h2 className="text-lg font-semibold">版本</h2>
            <div className="mt-2 flex flex-wrap">
              {githubStats?.release ? (
                <Link
                  href={githubStats.release.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group link-accent"
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      icon="mdi:tag-outline"
                      aria-hidden="true"
                      className="text-green-500"
                      width="24"
                    />
                    <div className="flex flex-col items-start">
                      <span className="text-base font-bold underline-offset-4 group-hover:underline">
                        {githubStats.release.name}
                        {githubStats.release.prerelease && "（預發布）"}
                      </span>
                      <span className="text-muted-foreground group-hover:text-foreground text-xs transition-colors">
                        {formatDistance(
                          new Date(githubStats.release.published_at),
                          new Date(),
                          { addSuffix: true, locale: zhTW },
                        )}
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <p className="text-muted-foreground">無版本資料</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 py-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">貢獻者</h2>
              {githubStats?.contributors && (
                <Badge variant="outline" className="px-2">
                  {githubStats.contributors.length}
                </Badge>
              )}
            </div>
            <div className="mt-2 flex flex-col flex-wrap gap-2">
              {githubStats?.contributors?.map((contributor) => (
                <Link
                  key={contributor.id}
                  href={contributor.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group link-accent flex min-w-0 max-w-full flex-wrap items-center gap-2"
                >
                  {contributor.avatar_url && (
                    <Image
                      src={contributor.avatar_url}
                      alt=""
                      width={32}
                      height={32}
                      className={
                        contributor.type === "User"
                          ? "shrink-0 rounded-full"
                          : "shrink-0 rounded-sm"
                      }
                    />
                  )}
                  <span className="min-w-0 max-w-full font-bold underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">
                    {contributor.login}
                  </span>
                  {contributor.type === "User" ? (
                    <Badge variant="secondary">User</Badge>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 py-4">
            <h2 className="text-lg font-semibold">語言</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {githubStats?.languages ? (
                <LanguageStatsBar data={githubStats.languages} />
              ) : (
                <p className="text-muted-foreground">無語言資料</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
