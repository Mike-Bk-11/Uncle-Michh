import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Uncle Michh — Time Capsule",
  description: "Private memories for my nieces and nephews.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
