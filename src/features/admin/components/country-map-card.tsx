"use client";

import { ArrowRight, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
// Public-domain Natural Earth 1:110m country outlines, simplified from
// https://github.com/datasets/geo-countries/blob/main/data/countries-110m.geojson
import countryShapes from "@/features/admin/data/world-countries.json";

type Country = { name: string; code: string; users: number };

const number = new Intl.NumberFormat("en-NG");

function CountryRows({ items, limit }: { items: Country[]; limit?: number }) {
  const max = Math.max(1, ...items.map((item) => item.users));
  return (
    <ol className="divide-y divide-border/70">
      {(limit ? items.slice(0, limit) : items).map((item, index) => (
        <li
          key={`${item.code}-${item.name}`}
          className="flex items-center gap-3 py-2.5"
        >
          <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium" title={item.name}>
                {item.name}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {number.format(item.users)}
              </span>
            </div>
            <Progress
              value={(item.users / max) * 100}
              className="h-1.5"
              aria-label={`${item.name}: ${number.format(item.users)} active users`}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CountryMapCard({
  items,
  loading,
}: {
  items?: Country[];
  loading: boolean;
}) {
  const sorted = [...(items ?? [])].sort((a, b) => b.users - a.users);
  const usersByCode = new Map(
    sorted.map((item) => [item.code.toUpperCase(), item.users]),
  );
  const max = Math.max(1, ...sorted.map((item) => item.users));

  return (
    <Card className="gap-0 border border-border/60 py-0 shadow-sm">
      <CardHeader className="flex items-start justify-between border-b px-5 py-5 sm:px-6">
        <div>
          <CardTitle className="text-lg font-semibold">
            Visitors by country
          </CardTitle>
          <CardDescription className="mt-1">
            Where your audience is visiting from
          </CardDescription>
        </div>
        <Globe2 className="size-5 text-primary" aria-hidden="true" />
      </CardHeader>
      <CardContent className="px-5 py-5 sm:px-6">
        {loading ? (
          <Skeleton className="h-52 w-full" />
        ) : sorted.length ? (
          <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(160px,0.7fr)]">
            <div className="min-w-0 overflow-hidden rounded-xl bg-muted/20 p-2">
              <svg
                viewBox="0 0 720 360"
                className="h-auto w-full"
                role="img"
                aria-label="World map shaded by active users from each country"
              >
                {countryShapes.map((shape) => {
                  const count = usersByCode.get(shape.code) ?? 0;
                  return (
                    <path
                      key={shape.name}
                      d={shape.path}
                      fill={count ? "var(--primary)" : "var(--muted)"}
                      fillOpacity={
                        count ? 0.24 + 0.76 * Math.sqrt(count / max) : 1
                      }
                      stroke="var(--background)"
                      strokeWidth="0.7"
                      className="transition-[fill-opacity] duration-300 hover:fill-opacity-100 motion-reduce:transition-none"
                    >
                      <title>
                        {count
                          ? `${shape.name}: ${number.format(count)} active users`
                          : `${shape.name}: no activity reported`}
                      </title>
                    </path>
                  );
                })}
              </svg>
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Top countries</span>
                <span>Users</span>
              </div>
              <CountryRows items={sorted} limit={4} />
              {sorted.length > 4 && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="link" className="mt-2 h-auto p-0 text-xs">
                      View all {sorted.length} countries
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Visitors by country</DialogTitle>
                      <DialogDescription>
                        Active users in the selected report period
                      </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-[60vh] overflow-y-auto pr-2">
                      <CountryRows items={sorted} />
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-40 items-center justify-center text-sm text-muted-foreground">
            No country data in this period.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
