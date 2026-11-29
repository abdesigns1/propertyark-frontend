import Link from "next/link";
import { ArrowUpRight, Clock3, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BlogFeaturedImage } from "@/features/blog/components/blog-featured-image";
import type { BlogPostMetadata } from "@/features/blog/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function BlogPostCard({ post }: { post: BlogPostMetadata }) {
  const articlePath = `/blog/${post.slug}`;

  return (
    <Card className="group h-full gap-0 overflow-visible rounded-none bg-transparent py-0 shadow-none ring-0 transition-transform duration-300 hover:-translate-y-1">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted shadow-sm ring-1 ring-foreground/10">
        <Link
          href={articlePath}
          className="absolute inset-0"
          aria-label={`Read ${post.title}`}
        >
          <BlogFeaturedImage
            src={post.featuredImage}
            alt={post.featuredImageAlt}
            className="transition duration-500 group-hover:scale-105"
          />
        </Link>
        <Button
          asChild
          size="icon-lg"
          variant="ghost"
          className="absolute bottom-4 right-4 rounded-full bg-background/25 text-background shadow-[0_8px_24px_color-mix(in_oklch,var(--foreground),transparent_80%)] ring-1 ring-background/50 backdrop-blur-xl transition-all duration-300 hover:bg-background/40 hover:text-background group-hover:-translate-y-1 group-hover:translate-x-1"
        >
          <Link href={articlePath} aria-label={`Read ${post.title}`}>
            <ArrowUpRight />
          </Link>
        </Button>
      </div>

      <CardHeader className="gap-2 px-1 pb-0 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="ghost" className="px-0 text-primary">
            {post.category}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {formatDate(post.publishedAt)}
          </span>
        </div>
        <CardTitle className="line-clamp-2 text-xl leading-snug">
          <Link
            href={articlePath}
            className="transition-colors hover:text-primary"
          >
            {post.title}
          </Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="mt-2 px-1 pb-0">
        <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">
          {post.excerpt}
        </p>
      </CardContent>

      <CardFooter className="mt-auto justify-between gap-3 border-t-0 bg-transparent px-1 pb-0 pt-4 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{post.author}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5">
          <Clock3 className="size-3.5" aria-hidden="true" />
          {post.readingTimeMinutes} min read
        </span>
      </CardFooter>
    </Card>
  );
}
