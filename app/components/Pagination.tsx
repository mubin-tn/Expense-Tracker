"use client";

import { useEffect, useState } from "react";
import { PAGE_SIZES } from "../lib/utils";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onChange: (page: number, pageSize?: number) => void;
};

const GAP = "gap";

/**
 * Page numbers to show: a window of 5 around the current page, plus the first
 * and last page, with "…" for the skipped stretches. e.g. 1 2 3 4 5 … 62
 */
function pageItems(page: number, totalPages: number): (number | typeof GAP)[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  const items: (number | typeof GAP)[] = [];
  if (start > 1) items.push(1);
  if (start > 2) items.push(GAP);
  for (let number = start; number <= end; number++) items.push(number);
  if (end < totalPages - 1) items.push(GAP);
  if (end < totalPages) items.push(totalPages);
  return items;
}

export default function Pagination({ page, pageSize, total, totalPages, onChange }: Props) {
  const first = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(page * pageSize, total);
  const atStart = page <= 1;
  const atEnd = page >= totalPages;

  // Nothing to page through: hide it, unless a bigger page size was picked (keep the way back).
  if (totalPages <= 1 && pageSize === PAGE_SIZES[0]) return null;

  return (
    <nav className="pagination" aria-label="Pagination">
      <div className="pageInfo">
        <span className="pageRange">
          Showing <strong>{first}–{last}</strong> of <strong>{total}</strong> items
        </span>
        <span className="pageDivider" aria-hidden="true" />
        <label className="pageSize">
          <select value={pageSize} onChange={(e) => onChange(1, Number(e.target.value))} aria-label="Items per page">
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          per page
        </label>
      </div>

      <div className="pageControls">
        <button type="button" className="pageEdge" onClick={() => onChange(1)} disabled={atStart} aria-label="First page" title="First page">«</button>
        <button type="button" className="pageStep" onClick={() => onChange(page - 1)} disabled={atStart} aria-label="Previous page">
          <span aria-hidden="true">‹</span><span className="pageStepText">Previous</span>
        </button>
        {pageItems(page, totalPages).map((item, index) =>
          item === GAP ? (
            <span key={`gap-${index}`} className="pageGap" aria-hidden="true">…</span>
          ) : (
            <button
              key={item}
              type="button"
              className={item === page ? "pageNumber active" : "pageNumber"}
              onClick={() => onChange(item)}
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </button>
          )
        )}
        <button type="button" className="pageStep" onClick={() => onChange(page + 1)} disabled={atEnd} aria-label="Next page">
          <span className="pageStepText">Next</span><span aria-hidden="true">›</span>
        </button>
        <button type="button" className="pageEdge" onClick={() => onChange(totalPages)} disabled={atEnd} aria-label="Last page" title="Last page">»</button>
      </div>
    </nav>
  );
}

/**
 * Client-side paging for a list held in memory (e.g. a popup). Goes back to
 * page 1 whenever resetKey changes, such as when a filter changes.
 */
export function usePagedRows<T>(rows: T[], resetKey: string, defaultPageSize = PAGE_SIZES[0]) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  useEffect(() => setPage(1), [resetKey]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  return {
    pageRows: rows.slice((current - 1) * pageSize, current * pageSize),
    pagination: {
      page: current,
      pageSize,
      total: rows.length,
      totalPages,
      onChange: (next: number, nextSize?: number) => {
        if (nextSize && nextSize !== pageSize) { setPageSize(nextSize); setPage(1); }
        else setPage(next);
      },
    },
  };
}
