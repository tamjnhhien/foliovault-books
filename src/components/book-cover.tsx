import type { BookView } from "@/lib/types";
import { percent } from "@/lib/progress";
import { cn, hash } from "@/lib/utils";

/** Binding cloths. All carry white text at 4.5:1 or better. */
const CLOTH = ["#7a2e35", "#2b4468", "#25594a", "#80580f", "#5e3b66", "#47545e", "#1f5f6b", "#6b4630"];

export const cloth = (b: Pick<BookView, "title" | "author">) => CLOTH[hash(b.title + b.author) % CLOTH.length];

type CoverBook = Pick<BookView, "title" | "author" | "currentPage" | "totalPages">;

/** The ribbon hangs as far down the book as you have read. */
export function Ribbon({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null;
  return (
    <span
      aria-hidden
      className={cn("absolute top-0 w-1.5 bg-ribbon transition-[height] duration-300", className)}
      style={{
        height: `${Math.max(value, 8)}%`,
        clipPath: value >= 100 ? undefined : "polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 4px), 0 100%)",
      }}
    />
  );
}

/** A plain cloth cover. Decorative: the title is always written next to it. */
export function BookCover({ book, size = "sm" }: { book: CoverBook; size?: "sm" | "lg" }) {
  const large = size === "lg";
  return (
    <div
      aria-hidden
      className={cn(
        "relative shrink-0 overflow-hidden rounded-r-[4px] rounded-l-[2px] text-white ring-1 ring-black/10 ring-inset dark:ring-white/10",
        large ? "aspect-[2/3] w-full p-3 pl-4" : "h-16 w-11",
      )}
      style={{ backgroundColor: cloth(book) }}
    >
      <span className={cn("absolute inset-y-0 bg-black/20", large ? "left-1.5 w-px" : "left-1 w-px")} />
      {large ? (
        <div className="flex h-full flex-col justify-between pr-3 font-serif">
          <span className="line-clamp-5 text-lg leading-tight font-medium break-words">{book.title}</span>
          <span className="line-clamp-2 text-sm">{book.author}</span>
        </div>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center pl-1 font-serif text-xl">
          {book.title
            .replace(/^(the|a|an)\s+/i, "")
            .charAt(0)
            .toUpperCase()}
        </span>
      )}
      <Ribbon value={percent(book)} className={large ? "right-3" : "right-1 w-1"} />
    </div>
  );
}
