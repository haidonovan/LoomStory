import type { Metadata, Viewport } from "next";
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
    "Plan your novel on an auto-arranging story tree: Series → Arc → three Acts → Chapter → Big P → beats. Pan, zoom, write, and let the map organize itself.",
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

// The whole app is a dark experience — tell the browser so the mobile
// address bar / overscroll areas match instead of flashing white.
export const viewport: Viewport = {
  themeColor: "#0b0913",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // `dark` flips the shadcn/ui semantic tokens (toasts, popovers, rings…)
    // to their dark values so nothing renders light-on-dark by accident.
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
