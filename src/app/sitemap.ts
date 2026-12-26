import type { MetadataRoute } from "next";

import {
  getAllCategories,
  getAllPostsMeta,
  getAllSeries,
  getAllTags,
} from "@/lib/posts";
import { discoverable } from "@/lib/photo-collection";
import { siteConfig } from "@/lib/site";
import { projects } from "@/lib/projects";
import { getPublicCaseStudies } from "@/lib/case-studies";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;

  // Omit build timestamps. Only articles have a known editorial date.
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/blog",
    "/blog/category",
    "/blog/tag",
    "/projects",
    "/about",
    ...(discoverable ? ["/photos"] : []),
    "/link",
  ].map((route) => ({
    url: `${base}${route}`,
  }));

  const postRoutes: MetadataRoute.Sitemap = getAllPostsMeta().map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.updated ?? post.date),
  }));

  const projectRoutes: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${base}/projects/${project.slug}`,
  }));

  const caseStudyRoutes: MetadataRoute.Sitemap = (
    await getPublicCaseStudies()
  ).map(({ href }) => ({ url: `${base}${href}` }));

  const categoryRoutes: MetadataRoute.Sitemap = getAllCategories().map(
    (category) => ({
      url: `${base}/blog/category/${encodeURIComponent(category.name)}`,
    }),
  );

  const tagRoutes: MetadataRoute.Sitemap = getAllTags().map((tag) => ({
    url: `${base}/blog/tag/${encodeURIComponent(tag.name)}`,
  }));

  const seriesRoutes: MetadataRoute.Sitemap = getAllSeries().map((series) => ({
    url: `${base}/blog/series/${encodeURIComponent(series.name)}`,
  }));

  return [
    ...staticRoutes,
    ...postRoutes,
    ...projectRoutes,
    ...caseStudyRoutes,
    ...categoryRoutes,
    ...tagRoutes,
    ...seriesRoutes,
  ];
}
