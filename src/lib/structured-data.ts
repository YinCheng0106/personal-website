import type { PostMeta } from "./posts";
import type { Project } from "./projects";
import { siteConfig } from "./site";

const base = siteConfig.url;
const context = "https://schema.org";

export const website = {
  "@context": context,
  "@type": "WebSite",
  "@id": `${base}/#website`,
  name: siteConfig.name,
  url: `${base}/`,
};

const author = {
  "@type": "Person",
  "@id": `${base}/about#person`,
  name: siteConfig.author,
  url: `${base}/about`,
};

export const profile = {
  "@context": context,
  "@type": "ProfilePage",
  "@id": author.url,
  url: author.url,
  mainEntity: { ...author, sameAs: ["https://github.com/YinCheng0106"] },
};

export function blogPosting(post: PostMeta) {
  const url = `${base}/blog/${post.slug}`;
  return {
    "@context": context,
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated,
    author,
    image: `${url}/og`,
    url,
    keywords: post.tags.join(", "),
    articleSection: post.category,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
}

// A product can span several repositories. Don't infer authorship from a link.
function projectEntity(project: Project) {
  const url = `${base}/projects/${project.slug}`;
  return {
    "@type": "CreativeWork",
    "@id": `${url}#project`,
    url,
    name: project.title,
  };
}

export function projectWork(project: Project) {
  return {
    "@context": context,
    ...projectEntity(project),
    description: project.summary,
  };
}

export function caseStudyArticle(article: {
  href: string;
  title: string;
  description: string;
  project: Project;
}) {
  const url = base + article.href;
  const about = projectEntity(article.project);
  return {
    "@context": context,
    "@type": "Article",
    "@id": `${url}#article`,
    url,
    headline: article.title,
    description: article.description,
    image: `${about.url}/og`,
    about,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
}
