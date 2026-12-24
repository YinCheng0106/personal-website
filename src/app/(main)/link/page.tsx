"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "motion/react";
import { notoSerifTC } from "@/app/fonts";

import CircularText from "@/components/ui/circularText";

export default function LinkPage() {
  const links = [
    { href: "https://github.com/YinCheng0106", label: "GitHub" },
    {
      href: "https://www.instagram.com/_yincheng_",
      label: "Instagram",
      icon: "",
    },
    { href: "https://www.threads.com/@_yincheng_", label: "Threads" },
    {
      href: "https://www.linkedin.com/in/yin-cheng-wen-94b18a27a/",
      label: "LinkedIn",
    },
  ];

  return (
    <div className="container flex flex-col items-center select-none">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        viewport={{ once: true }}
        // Contain the rotating letter boxes; the visible ring fits inside this row.
        className="my-8 flex w-full flex-col items-center gap-4 overflow-x-clip"
      >
        <div className="relative flex items-center justify-center">
          <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
            <Image
              src="/me/avatar.jpg"
              alt="YinCheng"
              width={120}
              height={120}
              className="rounded-full"
            />
          </div>
          <CircularText
            text="YinCheng • YinCheng • YinCheng • "
            className={`text-primary ${notoSerifTC.className} z-20 h-[170px] w-[170px] font-bold`}
            spinDuration={12}
            onHover="slowDown"
          />
        </div>
        <h1 className={`text-4xl font-bold ${notoSerifTC.className}`}>
          YinCheng
        </h1>
      </motion.div>
      <div className="flex w-full flex-col items-center">
        {links.map((link) => (
          <motion.div
            data-focus-entrance
            tabIndex={-1}
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }}
            whileInView={{ opacity: 1, y: 0 }}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            key={link.href}
            className="w-full"
          >
            <Link
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-full"
            >
              <div
                className={`${notoSerifTC.className} bg-accent hover:bg-accent/80 my-2 transform rounded-full px-6 py-3 text-center font-semibold duration-200 ease-in-out active:scale-95`}
              >
                {link.label}
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
