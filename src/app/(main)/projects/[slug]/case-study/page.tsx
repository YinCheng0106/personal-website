import { JsonLd } from "@/components/app/jsonLd";
import { caseStudyArticle } from "@/lib/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicCaseStudyBySlug } from "@/lib/case-studies";
import { pageMetadata } from "@/lib/page-metadata";

// Read the packaged local article on the server, including in production.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getPublicCaseStudyBySlug((await params).slug);
  if (!article) notFound();

  return pageMetadata({
    path: article.href,
    title: article.title,
    description: article.description,
    image: `/projects/${article.project.slug}/og`,
    imageAlt: article.project.title,
    article: {},
  });
}

export default async function CaseStudyPage({ params }: Props) {
  const article = await getPublicCaseStudyBySlug((await params).slug);
  if (!article) notFound();

  return (
    <div className="case-study mx-auto w-full max-w-3xl min-w-0 py-4 sm:py-8">
      <JsonLd data={caseStudyArticle(article)} />
      <Link href={`/projects/${article.project.slug}`} className="link">
        ← 返回 {article.project.title}
      </Link>
      {article.project.overview && (
        <aside className="mt-6 border-l-2 pl-4 text-sm leading-6" aria-label="版本說明">
          <p className="font-medium">{article.project.overview.status}</p>
          {article.project.id === "personai-api" && article.project.contributionEvidence?.[0] && (
            <p className="mt-1">
              下文保留開發當時的規劃。展場版完成了深蹲與伏地挺身計次、姿勢提示、訓練紀錄和雙人對戰。
              <a
                className="link inline-block underline underline-offset-4"
                href={article.project.contributionEvidence[0].href}
              >
                查看展場版本與資料流程
              </a>
            </p>
          )}
        </aside>
      )}
      <article
        aria-label={article.title}
        className="prose dark:prose-invert prose-h1:text-3xl prose-h1:leading-snug prose-h2:mt-10 prose-h2:text-2xl prose-p:leading-8 sm:prose-h1:text-4xl mt-8 max-w-none break-words"
      >
        {article.content}
      </article>
    </div>
  );
}
