"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CodeBadge } from "@/components/app/codeBadge";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@iconify-icon/react";
import { motion, useReducedMotion } from "motion/react"
import type { ProjectV2 } from "@/lib/project-v2";
import type { GitHubSummary } from "@/lib/github-types";

interface Props {
  project: Pick<ProjectV2, "slug" | "title" | "summary"> &
    Pick<ProjectV2["presentation"], "featured" | "language">;
  stats: GitHubSummary | null;
}

export function ProjectCard({ project, stats }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="featured-project h-full motion-reduce:!transform-none motion-reduce:!opacity-100"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
      whileHover={
        reduce
          ? undefined
          : { y: -6, transition: { type: "spring", stiffness: 300, damping: 20 } }
      }
    >
      <Link
        href={`/projects/${project.slug}`}
        className="project-link flex h-full flex-col rounded-xl"
      >
        <Card className="group flex h-full flex-col overflow-hidden transition-[box-shadow,border-color] duration-300 hover:border-foreground/20 hover:shadow-lg">
          <CardHeader className="space-y-3 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon icon="iconoir:repository" />
                <CardTitle className="line-clamp-1 text-lg">
                  {project.title}
                </CardTitle>
              </div>
              {project.featured && (
                <Badge variant="secondary" className="text-xs">
                  <Icon icon="mdi:star" />
                  精選
                </Badge>
              )}
            </div>
            <CardDescription className="line-clamp-3 text-sm">
              {project.summary}
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-auto pt-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {project.language && (
                <CodeBadge lang={project.language} type="icon" />
              )}
              {stats?.stars !== undefined && (
                <div className="text-muted-foreground flex items-center gap-1">
                  <Icon icon="mdi:star-outline" aria-hidden="true" />
                  <span className="sr-only">Stars </span>
                  {stats.stars}
                </div>
              )}
              {stats?.forks !== undefined && (
                <div className="text-muted-foreground flex items-center gap-1">
                  <Icon icon="mdi:source-fork" aria-hidden="true" />
                  <span className="sr-only">Forks </span>
                  {stats.forks}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );
}
