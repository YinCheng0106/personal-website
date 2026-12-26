import type { Metadata } from "next";
import { siteConfig } from "./site";

type PageInfo = {
  path: string;
  title: string;
  description: string;
  image: `/${string}`;
  imageAlt?: string;
  article?: {
    authors?: string[];
    tags?: string[];
    publishedTime?: string;
    modifiedTime?: string;
  };
};

// Next replaces nested metadata, including alternates, at each route segment.
export function pageMetadata({
  path,
  title,
  description,
  image,
  imageAlt = title,
  article,
}: PageInfo): Metadata {
  // Next serializes an origin-only canonical without a trailing slash.
  const url = path === "/" ? siteConfig.url : siteConfig.url + path;
  const images = [
    { url: siteConfig.url + image, width: 1200, height: 630, alt: imageAlt },
  ];
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": [
          { url: "/rss.xml", title: siteConfig.blog.title },
        ],
      },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      images,
      ...(article ? { type: "article", ...article } : { type: "website" }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images,
    },
  };
}
