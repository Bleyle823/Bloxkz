import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bloxkz",
  description: "A team of agents that pays USDC on Arc and files the receipt on Walrus.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
