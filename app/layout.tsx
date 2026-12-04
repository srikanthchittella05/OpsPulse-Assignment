import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpsPulse | Usage overview",
  description: "Review historical usage and performance across services.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
