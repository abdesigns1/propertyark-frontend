"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  seasonalHomePhase,
  type SeasonalHomePhase,
} from "@/lib/seasonal-homepage";

function useSeasonalHomePhase() {
  const [phase, setPhase] = useState<SeasonalHomePhase | null>(null);

  useEffect(() => {
    const update = () => setPhase(seasonalHomePhase(new Date()));
    update();
    const interval = window.setInterval(update, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return phase;
}

export function SeasonalHeroGreeting() {
  const phase = useSeasonalHomePhase();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!phase) return;

    const storageKey = "propertyark:seasonal-greeting:2026-2027";
    const frame = window.requestAnimationFrame(() => {
      try {
        if (window.sessionStorage.getItem(storageKey)) return;
        window.sessionStorage.setItem(storageKey, "shown");
      } catch {
        // The greeting should still appear when storage is unavailable.
      }
      setOpen(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  if (!phase) return null;

  return (
    <div className="mb-5 flex justify-center lg:justify-start">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border border-secondary/75 bg-primary/90 px-3 py-2 text-xs font-semibold tracking-wide text-primary-foreground shadow-[0_0_24px_rgba(255,122,51,0.25)] backdrop-blur-sm transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary sm:px-4 sm:text-sm"
          >
            <Sparkles className="size-4 shrink-0 text-secondary" aria-hidden />
            {phase === "christmas"
              ? "Season’s greetings from PropertyArk"
              : "Happy New Year from PropertyArk"}
          </button>
        </DialogTrigger>
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto border border-secondary/25 bg-background p-0 text-foreground shadow-2xl sm:max-w-lg motion-reduce:animate-none"
        >
          <div className="relative isolate overflow-hidden bg-primary px-6 pb-9 pt-12 text-center text-primary-foreground sm:px-10 sm:pb-10 sm:pt-14">
            <DialogClose asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close season’s greetings"
                className="absolute right-3 top-3 z-10 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              >
                <X className="size-5" />
              </Button>
            </DialogClose>
            <div
              className="pointer-events-none absolute inset-0 -z-10"
              aria-hidden
            >
              <span className="holiday-sparkle absolute left-[10%] top-[31%] text-xl text-secondary">
                ✦
              </span>
              <span className="holiday-sparkle absolute left-[22%] top-[12%] text-sm text-white/80">
                ✦
              </span>
              <span className="holiday-sparkle absolute right-[12%] top-[25%] text-lg text-secondary">
                ✦
              </span>
              <span className="holiday-sparkle absolute bottom-[17%] right-[21%] text-sm text-white/80">
                ✦
              </span>
              <span className="absolute -bottom-20 -right-12 size-44 rounded-full bg-secondary/25 blur-3xl" />
            </div>
            <div
              className="holiday-baubles pointer-events-none absolute inset-x-0 top-0 flex justify-around"
              aria-hidden
            >
              {[0, 1, 2, 3, 4].map((index) => (
                <span
                  key={index}
                  className="holiday-bauble flex flex-col items-center"
                >
                  <span className="h-5 w-px bg-white/40 sm:h-7" />
                  <span
                    className={
                      index % 2 === 0
                        ? "size-2.5 rounded-full bg-secondary shadow-[0_0_12px_var(--secondary)]"
                        : "size-2 rounded-full bg-white shadow-[0_0_10px_white]"
                    }
                  />
                </span>
              ))}
            </div>
            <div className="relative mx-auto mb-5 flex size-20 items-center justify-center rounded-full border border-secondary/55 bg-white shadow-[0_0_30px_rgba(255,122,51,0.22)] sm:size-24">
              <Image
                src="/PropertyArk%20Logo%20Icon%201.png"
                alt="PropertyArk logo"
                width={64}
                height={40}
                className="h-auto w-14 object-contain sm:w-16"
              />
            </div>
            <DialogHeader className="items-center gap-3 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-secondary sm:text-sm">
                A note from PropertyArk
              </p>
              <DialogTitle className="max-w-sm text-2xl font-bold leading-tight sm:text-3xl">
                {phase === "christmas"
                  ? "Merry Christmas and a Happy New Year!"
                  : "Happy New Year!"}
              </DialogTitle>
            </DialogHeader>
          </div>
          <div className="space-y-4 px-6 py-7 text-center sm:px-10 sm:py-8">
            <DialogDescription className="text-sm leading-7 text-foreground/80 sm:text-base">
              {phase === "christmas"
                ? "To everyone finding, sharing, or caring for a place this year: thank you for being part of PropertyArk. May your Christmas be filled with warmth, peace, and the people who make a house feel like home."
                : "Thank you for being part of the PropertyArk community. May this new year bring you fresh opportunities, meaningful connections, and a place where new memories can begin."}
            </DialogDescription>
            {phase === "christmas" && (
              <p className="text-sm leading-6 text-foreground/80 sm:text-base">
                We wish you beautiful new beginnings in the year ahead.
              </p>
            )}
            <p className="font-semibold text-primary">
              With warm wishes, the PropertyArk team.
            </p>
            <DialogClose asChild>
              <Button className="mt-2 w-full bg-secondary text-secondary-foreground hover:bg-secondary-hover sm:w-auto">
                Continue exploring
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SeasonalHomepageBanner() {
  const phase = useSeasonalHomePhase();
  if (!phase) return null;

  const christmas = phase === "christmas";

  return (
    <section
      aria-label={christmas ? "Christmas greeting" : "New Year greeting"}
      className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6 lg:px-8"
    >
      <div className="relative isolate overflow-hidden rounded-2xl border border-secondary/40 bg-primary px-5 py-6 text-primary-foreground shadow-lg sm:px-8 sm:py-8 lg:flex lg:items-center lg:justify-between lg:gap-8 lg:px-10">
        <div
          className="pointer-events-none absolute -right-12 -top-20 -z-10 size-56 rounded-full bg-secondary/30 blur-3xl sm:size-72"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex justify-around border-t border-secondary/30 text-secondary/80"
          aria-hidden
        >
          <span className="text-lg">✦</span>
          <span className="text-xs">✦</span>
          <span className="text-base">✦</span>
          <span className="text-xs">✦</span>
          <span className="text-lg">✦</span>
        </div>
        <div className="max-w-2xl">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-secondary sm:text-sm">
            <Sparkles className="size-4" aria-hidden />
            {christmas ? "A season for home" : "A fresh start"}
          </p>
          <h2 className="text-xl font-semibold leading-tight sm:text-2xl lg:text-3xl">
            {christmas
              ? "Make room for new memories this Christmas."
              : "Your next chapter starts with the right place."}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
            Explore verified homes and shortlets across Nigeria, wherever this
            season takes you.
          </p>
        </div>
        <Button
          asChild
          className="mt-5 w-full bg-secondary text-secondary-foreground hover:bg-secondary-hover sm:w-auto lg:mt-0 lg:shrink-0"
        >
          <Link href="/properties">
            Browse properties
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
