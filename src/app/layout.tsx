import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Storyloom — Rule-Tree Mind Maps for Novelists",
  description:
    "Plan your novel on an auto-arranging story tree: Series → Arc → Volume → Act → Chapter → Big P → beats. Pan, zoom, write, and let the map organize itself.",
  keywords: ["novel writing", "mind map", "story structure", "story tree", "beat sheet", "writing tool"],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "Storyloom",
    description: "Rule-tree mind maps for novelists",
    siteName: "Storyloom",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
