"use client";

import { StarIcon } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { setRating } from "@/server/actions";

const STARS = [1, 2, 3, 4, 5];

export function Stars({ value }: { value: number | null }) {
  if (!value) return null;
  return (
    <span role="img" aria-label={`Rated ${value} out of 5`} className="inline-flex text-star">
      {STARS.map((n) => (
        <StarIcon key={n} className={cn("size-3.5", n <= value ? "fill-current" : "opacity-35")} />
      ))}
    </span>
  );
}

export function RatingInput({ bookId, value }: { bookId: string; value: number | null }) {
  const [, start] = useTransition();
  const [rating, show] = useOptimistic(value);

  const rate = (n: number) =>
    start(async () => {
      const next = n === rating ? null : n;
      show(next);
      const r = await setRating(bookId, next);
      if (!r.ok) toast.error(r.error);
    });

  return (
    <div role="group" aria-label="Your rating" className="-ml-2.5 flex text-star md:-ml-1">
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => rate(n)}
          aria-pressed={rating === n}
          aria-label={rating === n ? "Clear rating" : `Rate ${n} out of 5`}
          className="flex size-11 items-center justify-center rounded-md hover:bg-accent md:size-8"
        >
          <StarIcon className={cn("size-5", rating && n <= rating ? "fill-current" : "opacity-45")} />
        </button>
      ))}
    </div>
  );
}
