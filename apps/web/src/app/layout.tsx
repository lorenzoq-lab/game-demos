// The root layout: fonts, the site skin's tokens, and the page shell.
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { en_US } from "@/i18n/en_US";
import { siteCss } from "@/skin/site-css";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: {
    default: en_US["site.name"] ?? "",
    template: `%s · ${en_US["site.name"]}`,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <head>
        <style>{siteCss}</style>
      </head>
      <body className="min-h-dvh bg-bg font-body text-text antialiased">
        {children}
      </body>
    </html>
  );
}
