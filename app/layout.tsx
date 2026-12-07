import "./globals.css";
import type { ReactNode } from "react";
import AppShell from "./components/AppShell";

export const metadata = { title: "Expense Tracker" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
