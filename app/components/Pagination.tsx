"use client";

import { PAGE_SIZES } from "../lib/utils";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onChange: (page: number, pageSize?: number) => void;
};

export default function Pagination({ page, pageSize, total, totalPages, onChange }: Props) {
  return (
    <div className="pagination">
      <label>
        Rows per page
        <select value={pageSize} onChange={(e) => onChange(1, Number(e.target.value))}>
          {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <span>{total ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, total)} of {total}</span>
      <button className="prevPage" onClick={() => onChange(page - 1)} disabled={page === 1}>
        ◀️ Previous
      </button>
      <button className="nextPage" onClick={() => onChange(page + 1)} disabled={page === totalPages}>
        Next ▶️
      </button>
    </div>
  );
}
