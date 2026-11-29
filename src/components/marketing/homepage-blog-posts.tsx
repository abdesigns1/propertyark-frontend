"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BookOpenText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { BlogPostCard } from "@/features/blog/components/blog-post-card";
import type { BlogPostMetadata } from "@/features/blog/types";
import { CONTAINER, cn } from "@/lib/utils";

interface HomepageBlogPostsProps {
  posts: BlogPostMetadata[];
}

export function HomepageBlogPosts({ posts }: HomepageBlogPostsProps) {
  const [api, setApi] = useState<CarouselApi>();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);

  const updateCarouselState = useCallback((carouselApi: CarouselApi) => {
    if (!carouselApi) return;
    setSelectedIndex(carouselApi.selectedScrollSnap());
    setScrollSnaps(carouselApi.scrollSnapList());
  }, []);

  useEffect(() => {
    if (!api) return;

    const frame = window.requestAnimationFrame(() => updateCarouselState(api));
    api.on("select", updateCarouselState);
    api.on("reInit", updateCarouselState);

    return () => {
      window.cancelAnimationFrame(frame);
      api.off("select", updateCarouselState);
      api.off("reInit", updateCarouselState);
    };
  }, [api, updateCarouselState]);

  if (!posts.length) return null;

  return (
    <section
      aria-labelledby="homepage-blog-posts-heading"
      className="py-16 sm:py-20 lg:py-24"
    >
      <div className={CONTAINER}>
        <div className="mb-9 flex flex-col gap-6 sm:mb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <span className="mb-4 flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <BookOpenText className="size-5" aria-hidden="true" />
            </span>
            <h2
              id="homepage-blog-posts-heading"
              className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
            >
              Latest property guides and insights
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Read practical guidance for buying, renting, investing in, and
              listing property across Nigeria.
            </p>
          </div>

          <Button asChild size="lg" className="w-fit rounded-full">
            <Link href="/blog">
              View more articles
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>

        <Carousel
          opts={{ align: "start" }}
          setApi={setApi}
          aria-label="Latest PropertyArk blog posts"
        >
          <CarouselContent className="-ml-5 items-stretch">
            {posts.map((post, index) => (
              <CarouselItem
                key={post.slug}
                className="h-auto pl-5 md:basis-1/2 xl:basis-1/3"
                aria-label={`${index + 1} of ${posts.length}`}
              >
                <BlogPostCard post={post} />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {scrollSnaps.length > 1 ? (
          <div
            className="mt-7 flex items-center justify-center gap-1"
            aria-label="Select a blog post slide"
          >
            {scrollSnaps.map((_, index) => (
              <Button
                key={index}
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => api?.scrollTo(index)}
                aria-label={`Go to blog post slide ${index + 1}`}
                aria-current={selectedIndex === index ? "true" : undefined}
                className="rounded-full"
              >
                <span
                  className={cn(
                    "h-2 rounded-full bg-primary/20 transition-all",
                    selectedIndex === index ? "w-7 bg-primary" : "w-2",
                  )}
                />
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
