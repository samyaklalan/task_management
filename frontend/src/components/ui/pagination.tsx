import { ChevronLeft, ChevronRight } from "lucide-react";

import type { Pagination as PaginationData } from "@/types/api";

import { Button } from "./button";

/** "Showing 21–40 of 137" + previous/next (14.3). */
export function Pagination({
  data,
  onPage,
  noun = "results",
  query,
}: {
  data: PaginationData;
  onPage: (page: number) => void;
  noun?: string;
  query?: string;
}) {
  const { page, page_size, total_items, total_pages } = data;
  if (total_items === 0) return null;
  const from = (page - 1) * page_size + 1;
  const to = Math.min(page * page_size, total_items);
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-zinc-600">
      <p className="text-black">
        Showing <span className="font-medium text-black">{from}–{to}</span> of{" "}
        <span className="font-medium text-black">{total_items}</span> {noun}
        {query ? <> for &ldquo;{query}&rdquo;</> : null}
      </p>
      {total_pages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="border-black text-black disabled:text-black"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            icon={<ChevronLeft className="size-4" aria-hidden="true" />}
          >
            Previous
          </Button>
          <span>
            Page {page} of {total_pages}
          </span>
          <Button size="sm" className="border-black text-black disabled:text-black" disabled={page >= total_pages} onClick={() => onPage(page + 1)}>
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  );
}