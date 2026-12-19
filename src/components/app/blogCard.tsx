"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@iconify-icon/react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PostMeta } from "@/lib/posts";

interface Props {
  post: PostMeta;
  heading?: "h2" | "h3";
}

export function BlobCard({ post, heading: Heading = "h2" }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="blog-card"
      initial={reduce ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
      whileHover={
        reduce
          ? undefined
          : {
              y: -6,
              transition: { type: "spring", stiffness: 300, damping: 20 },
            }
      }
    >
      <Card className="group hover:border-foreground/20 relative flex h-full flex-1 flex-col overflow-hidden transition-[box-shadow,border-color] duration-300 hover:shadow-lg">
        {/* 覆蓋整張卡片的連結，讓卡片任意處可點進文章；tag 連結以 z-10 浮於其上 */}
        <Link
          href={`/blog/${post.slug}`}
          aria-label={post.title}
          className="absolute inset-0 z-1 rounded-xl focus-visible:-outline-offset-4"
        />
        {post.cover && (
          <div className="relative -mt-6 mb-2 aspect-video w-full">
            <Image
              src={post.cover}
              alt={post.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        )}
        <CardHeader className="flex-1">
          <Heading className="text-lg leading-none font-semibold">
            {post.title}
          </Heading>
          <CardDescription className="line-clamp-2 text-sm">
            {post.description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mt-auto flex flex-col gap-4 text-sm">
            <div className="text-muted-foreground flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1">
                <Icon
                  icon="mdi:calendar"
                  className="size-3.5"
                  aria-hidden="true"
                />
                <span className="sr-only">發布日期</span>
                <time dateTime={post.date}>{post.formatDate}</time>
              </div>
              <div className="flex items-center gap-1">
                <Icon
                  icon="mdi:clock-time-four-outline"
                  className="size-3.5"
                  aria-hidden="true"
                />
                <span className="sr-only">閱讀時間</span>
                {post.readingTime}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <Badge
                  key={tag}
                  asChild
                  variant="secondary"
                  className="relative z-10 min-h-6 min-w-9 hover:underline"
                >
                  <Link href={`/blog/tag/${encodeURIComponent(tag)}`}>
                    {tag}
                  </Link>
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
