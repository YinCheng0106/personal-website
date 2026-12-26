"use client";

import Link from "next/link";
import Image from "next/image";
import { Icon } from "@iconify-icon/react";
import { Badge } from "@/components/ui/badge";
import { typeIcon } from "@/lib/project-icons";

type Props = {
  type: string;
  logo?: string;
  title: string;
  description: string;
  link: string;
  headingAs?: "h2" | "h3";
};

export function ProjectBlock({
  type,
  logo,
  title,
  description,
  link,
  headingAs: Heading = "h3",
}: Props) {
  return (
    <div className="listed-project group">
      <Link
        href={link}
        target="_self"
        onFocus={({ currentTarget }) => {
          // A partially visible card can still sit behind the sticky header on Shift+Tab.
          if (!currentTarget.matches(":focus-visible")) return;
          const { top, bottom } = currentTarget.getBoundingClientRect();
          const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          if (top < inset + 4 || bottom > window.innerHeight - 4) {
            currentTarget.scrollIntoView({ behavior: "instant", block: "center" });
          }
        }}
        className="project-link hover:bg-muted/20 block rounded-sm p-5 transition-[background-color,box-shadow] duration-300 hover:shadow-md"
        aria-label={`查看 ${title} 專案`}
      >
        <div className="flex items-start justify-center gap-4">
          <div className="shrink-0">
            {logo ? (
              <div className="relative aspect-square h-14 w-14 overflow-hidden rounded-md">
                <Image
                  src={logo}
                  alt={`${title} logo`}
                  width={56}
                  height={56}
                  className="object-contain transition-all duration-300 group-hover:brightness-100 group-hover:contrast-110"
                />
              </div>
            ) : (
              <div className="flex h-14 w-14 items-center justify-center">
                <Icon
                  icon={typeIcon[type] || "iconoir:code"}
                  width={56}
                  height={56}
                  className="text-muted-foreground group-hover:text-foreground transition-colors duration-150"
                />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Heading className="text-muted-foreground group-hover:text-foreground text-lg font-semibold transition-colors duration-150">
                {title}
              </Heading>
              <Badge
                variant="secondary"
                className="group-hover:text-foreground text-xs transition-colors duration-150"
              >
                {type}
              </Badge>
            </div>
            <p className="text-muted-foreground group-hover:text-foreground text-sm leading-6 transition-colors duration-150">
              {description}
            </p>
          </div>
        </div>
      </Link>
    </div>
  );
}
