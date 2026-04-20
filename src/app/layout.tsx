import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MemWal Assistant",
  description: "Persistent AI assistant powered by MemWal + Walrus + Sui",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
