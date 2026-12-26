"use client";

import Image from "next/image";
import Link from "next/link";
import * as motion from "motion/react-m";
import { Github, Instagram, Linkedin } from "lucide-react";
import { ThreadsIcon, XIcon } from "@/components/app/socialIcons";
import { notoSerifTC } from "@/app/fonts";

import { SectionTitle } from "@/components/app/sectionTitle";
import { LogoBadge } from "@/components/app/logoBadge";
import { Roadmap } from "@/components/app/roadmap";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const contactLinks = [
  { href: "https://www.instagram.com/_yincheng_", label: "Instagram", icon: Instagram },
  { href: "https://www.threads.com/@_yincheng_", label: "Threads", icon: ThreadsIcon },
  { href: "https://x.com/Yin_Cheng0106", label: "X", icon: XIcon },
  { href: "https://www.linkedin.com/in/yin-cheng-wen-94b18a27a/", label: "LinkedIn", icon: Linkedin },
  { href: "https://github.com/YinCheng0106", label: "GitHub", icon: Github },
]

export function AboutContent() {
  return (
    <div
      className="min-h-screen px-4 py-0 select-none md:py-8"
      onFocus={({ target }) => {
        // WebKit can defer native scrolling past the first frame on Shift+Tab.
        if (!target.matches("a:focus-visible")) return;
        const { top, bottom } = target.getBoundingClientRect();
        if (bottom <= 0 || top >= window.innerHeight) {
          target.scrollIntoView({ behavior: "instant", block: "center" });
        }
      }}
    >
      <div className="mx-auto max-w-5xl space-y-20">
        <section className="grid items-center gap-8 md:grid-cols-2">
          <div className="md:col-span-1">
            <div className="relative aspect-square overflow-hidden rounded-full">
              <Image
                src="/me/avatar.jpg"
                alt="YinCheng"
                fill
                className="object-cover"
              />
            </div>
          </div>

          <div
            data-focus-entrance
            className={`${notoSerifTC.className} md:col-span-1`}
          >
            <h1 className={`mb-4 text-4xl font-bold`}> YinCheng</h1>
            <p className="text-muted-foreground mb-3 text-lg leading-relaxed">
              我從網頁前端開始，後來也用 Flutter 和 Swift 做行動應用。
            </p>
            <p className="text-muted-foreground mb-3 text-lg leading-relaxed">
              我關心介面怎麼回應意外狀況，像是天氣資料過期，或相機把坐著屈膝算成一次深蹲。這些問題讓我學會把使用情境寫進測試。
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="secondary" size="sm" asChild>
                <Link href="https://github.com/YinCheng0106" target="_blank">
                  <Github aria-hidden="true" className="mr-1" size={16} />
                  GitHub
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section>
          <SectionTitle title="我做過的專案" />
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Card
                className={`${notoSerifTC.className} border-muted shadow md:col-span-1 h-full`}
              >
                <CardHeader className="flex flex-inline justify-between">
                  <CardTitle className={`text-2xl font-semibold`}>
                    團隊協作
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <LogoBadge logo="devicon:flutter" size={24} />
                    <LogoBadge logo="devicon:swift" size={24} />
                  </div>
                </CardHeader>
                <CardContent data-focus-entrance>
                  <p className="text-muted-foreground text-lg">
                    在 ExpTechTW 的 DPIP，我用 SwiftUI 和 WidgetKit 做天氣小工具。系統未必準時更新，所以我讓畫面在預報到期時停止顯示舊資料。
                  </p>
                  <Link href="/projects/dpip/case-study" className="link mt-4 inline-block underline underline-offset-4">
                    DPIP 的小工具如何更新
                  </Link>
                </CardContent>
              </Card>
            </div>
            <div>
              <Card
                className={`${notoSerifTC.className} border-muted shadow md:col-span-1 h-full`}
              >
                <CardHeader className="flex flex-inline justify-between">
                  <CardTitle className={`text-2xl font-semibold`}>
                    畢業專題
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <LogoBadge logo="devicon:nextjs" size={24} />
                    <LogoBadge logo="devicon:python" size={24} />
                  </div>
                </CardHeader>
                <CardContent data-focus-entrance>
                  <p className="text-muted-foreground text-lg">
                    我在 PersonAI 擔任組長，和組員一起研究運動計次。為了分辨深蹲和坐姿屈膝，我把髖部移動也納入判斷。專題已完成。
                  </p>
                  <Link href="/projects/personai-api/case-study" className="link mt-4 inline-block underline underline-offset-4">
                    PersonAI 的深蹲誤計案例
                  </Link>
                </CardContent>
              </Card>
            </div>
            <div>
              <Card
                className={`${notoSerifTC.className} border-muted shadow md:col-span-1 h-full`}
              >
                <CardHeader className="flex flex-inline justify-between">
                  <CardTitle className={`text-2xl font-semibold`}>
                    網站開發
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <LogoBadge logo="devicon:react" size={24} />
                    <LogoBadge logo="devicon:tailwindcss" size={24} />
                  </div>
                </CardHeader>
                <CardContent data-focus-entrance>
                  <p className="text-muted-foreground text-lg">
                    這個網站用 Next.js 製作。我把文章和專案說明放在儲存庫裡，也測試關閉 JavaScript 後，讀者能不能走到想看的內容。
                  </p>
                  <Link href="/projects/personal-website" className="link mt-4 inline-block underline underline-offset-4">
                    本站的發布與測試流程
                  </Link>
                </CardContent>
              </Card>
            </div>
            <div>
              <Card
                className={`${notoSerifTC.className} border-muted shadow md:col-span-1 h-full`}
              >
                <CardHeader className="flex flex-inline justify-between">
                  <CardTitle className={`text-2xl font-semibold`}>
                    資料串接
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <LogoBadge logo="devicon:discordjs" size={24} />
                    <LogoBadge logo="logos:discord-icon" size={24} />
                  </div>
                </CardHeader>
                <CardContent data-focus-entrance>
                  <p className="text-muted-foreground text-lg">
                    我開發並開源了 YINLA，讓大家在 Discord 查詢臺灣的生活資訊。一次重複推播的問題，讓我從油價來源一路追到資料庫裡的日期欄位。
                  </p>
                  <Link href="/projects/yinla-bot/case-study" className="link mt-4 inline-block underline underline-offset-4">
                    YINLA 的油價通知修正
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
        <section>
          <SectionTitle title="歷程" />
          <Roadmap />
        </section>
        <section>
          <SectionTitle title="聯絡" />
          <div className="flex items-center justify-center gap-2">
            {contactLinks.map((link) => (
              <Tooltip key={link.href}>
                <TooltipTrigger asChild>
                  <motion.a
                    data-focus-entrance
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    href={link.href}
                    aria-label={link.label}
                    // The tooltip repeats the name, so avoid a duplicate description.
                    aria-describedby={undefined}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="link grid size-11 place-items-center"
                  >
                    <link.icon aria-hidden="true" />
                  </motion.a>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={10}>{link.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
