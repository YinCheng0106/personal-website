"use client";

import Link from "next/link";
import { playfairDisplay, notoSerifTC } from "@/app/fonts";
import { usePathname } from "next/navigation";
import {
  BookMarked,
  Camera,
  Github,
  Info,
  Instagram,
  Newspaper,
} from "lucide-react";
import { ThreadsIcon } from "./socialIcons";

import { ModeToggle } from "@/components/app/themeSwitch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const destinations = [
  { label: "專案", href: "/projects", icon: BookMarked },
  { label: "部落格", href: "/blog", icon: Newspaper },
  { label: "關於我", href: "/about", icon: Info },
];

export default function AppHeader({ showPhotos }: { showPhotos: boolean }) {
  const navItems = showPhotos
    ? [...destinations, { label: "攝影", href: "/photos", icon: Camera }]
    : destinations;
  const pathname = usePathname();
  function current(href: string) {
    if (pathname === href) return "page";
    if (pathname.startsWith(href + "/")) return "location";
  }

  return (
    <header
      data-photos={showPhotos || undefined}
      className={`bg-background/95 [&_a]:outline-primary sticky top-0 z-40 flex items-center justify-between gap-2 px-4 py-[26px] backdrop-blur-sm select-none min-[375px]:px-8 md:py-8 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2`}
    >
      <Link
        href="/"
        aria-label="YinCheng 首頁"
        aria-current={current("/")}
        className="flex min-h-11 min-w-[34px] shrink-0 items-center transition-none md:min-h-8"
      >
        <span
          className={`${playfairDisplay.className} hidden text-2xl font-bold md:block`}
        >
          YinCheng
        </span>
        <span
          className={`${playfairDisplay.className} block text-2xl font-bold md:hidden`}
        >
          YC
        </span>
      </Link>
      <nav
        aria-label="主要導覽"
        className="[&_[aria-current]]:text-primary flex shrink-0 items-center md:gap-4 [&_a]:transition-[color]"
      >
        <div className="hidden gap-4 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.href === "/photos" ? false : undefined}
              aria-current={current(item.href)}
              className={`${notoSerifTC.className} link text-lg font-bold underline-offset-4 [&[aria-current]]:underline`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        {navItems.map(({ label, href, icon: Icon }) => (
          <Tooltip key={href}>
            <TooltipTrigger asChild>
              <Link
                href={href}
                prefetch={href === "/photos" ? false : undefined}
                aria-label={label}
                aria-current={current(href)}
                className="link nav-icon relative md:hidden"
              >
                <Icon aria-hidden="true" />
              </Link>
            </TooltipTrigger>
            <TooltipContent sideOffset={10}>{label}</TooltipContent>
          </Tooltip>
        ))}

        <Link
          className="link nav-icon"
          href="https://www.threads.com/@_yincheng_"
          aria-label="Threads"
          target="_blank"
        >
          <ThreadsIcon />
        </Link>
        <Link
          className="link nav-icon"
          href="https://www.instagram.com/_yincheng_"
          aria-label="Instagram"
          target="_blank"
        >
          <Instagram aria-hidden="true" />
        </Link>
        <Link
          className="link nav-icon"
          href="https://github.com/YinCheng0106"
          aria-label="GitHub"
          target="_blank"
        >
          <Github aria-hidden="true" />
        </Link>
        <ModeToggle />
      </nav>
    </header>
  );
}
