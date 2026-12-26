"use client";

import { useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { useHydrated } from "@/components/use-hydrated";
import { useTheme } from "next-themes";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ModeToggle() {
  const hydrated = useHydrated();
  const followingLink = useRef(false);
  const { setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={!hydrated}>
        <button
          type="button"
          className="link nav-icon outline-primary relative cursor-pointer transition-[color] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50 md:w-8"
        >
          <Sun
            size={24}
            className="scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90"
          />
          <Moon
            size={24}
            className="absolute scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0"
          />
          <span className="sr-only">切換主題</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onInteractOutside={({ target }) => {
          if (target instanceof Element && target.closest("a[href]")) {
            followingLink.current = true;
          }
        }}
        onCloseAutoFocus={(event) => {
          // A link can take focus during the exit animation. Restoring focus
          // to the trigger then interrupts native fragment scrolling.
          if (followingLink.current) event.preventDefault();
          followingLink.current = false;
        }}
      >
        <DropdownMenuItem onClick={() => setTheme("light")}>
          淺色
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          深色
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          系統
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
