"use client";

import type { Expense } from "../lib/types";
import { formatDate, money } from "../lib/utils";
import Modal, { stopPropagation } from "./Modal";

type Props = {
  title: string;
  subtitle: string;
  transactions: Expense[];
  emptyText: string;
  onClose: () => void;
};

export default function TransactionListModal({ title, subtitle, transactions, emptyText, onClose }: Props) {
  return (
    <Modal onClose={onClose}>
      <div className="transactionDetailModal" onMouseDown={stopPropagation}>
        <div className="formHead">
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" onClick={onClose}>×</button>
        </div>
        <div className="tableWrap">
          <table>
            <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Money In</th><th>Money Out</th><th>Notes</th></tr></thead>
            <tbody>
              {transactions.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>{item.title}</td>
                  <td>{item.type}</td>
                  <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                  <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                  <td>{item.notes}</td>
                </tr>
              ))}
              {!transactions.length && <tr><td colSpan={6} className="emptyLoanSummary">{emptyText}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
