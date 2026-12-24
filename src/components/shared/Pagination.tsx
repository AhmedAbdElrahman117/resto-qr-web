"use client";

import { useI18n } from "@/providers/I18nProvider";
import { formatNumber } from "@/lib/formatters";

function buildPaginationSequence(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);
  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

interface PaginationProps {
  page: number;
  totalPages: number;
  ariaLabel: string;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  ariaLabel,
  onPageChange,
  className = "directory-pagination"
}: PaginationProps) {
  const { ui, meta } = useI18n();
  if (totalPages <= 1) return null;

  const sequence = buildPaginationSequence(page, totalPages);

  return (
    <nav className={className} aria-label={ariaLabel}>
      <button
        type="button"
        className="directory-pagination-btn directory-pagination-prev"
        disabled={page <= 1}
        aria-label={ui.previousPage || "Previous"}
        onClick={() => onPageChange(page - 1)}
      >
        <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        <span>{ui.previousPage || "Previous"}</span>
      </button>

      <div className="directory-pagination-pages">
        {sequence.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span key={`e-${idx}`} className="directory-pagination-ellipsis" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              className={`directory-pagination-btn directory-pagination-number${entry === page ? " is-active" : ""}`}
              aria-current={entry === page ? "page" : undefined}
              onClick={() => onPageChange(entry)}
            >
              {formatNumber(entry, meta.locale)}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        className="directory-pagination-btn directory-pagination-next"
        disabled={page >= totalPages}
        aria-label={ui.nextPage || "Next"}
        onClick={() => onPageChange(page + 1)}
      >
        <span>{ui.nextPage || "Next"}</span>
        <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button>

      <span className="directory-pagination-info">
        {typeof ui.pageOfPages === "function"
          ? ui.pageOfPages(formatNumber(page, meta.locale), formatNumber(totalPages, meta.locale))
          : `Page ${formatNumber(page, meta.locale)} of ${formatNumber(totalPages, meta.locale)}`}
      </span>
    </nav>
  );
}
