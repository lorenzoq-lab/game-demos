// The root layout: fonts, the site skin's tokens, the page shell, and on a
// host with several instances (Vercel) a notice that games may drop.
import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { env } from "@/env";
import { en_US } from "@/i18n/en_US";
import { siteCss } from "@/skin/site-css";
import { HostNotice } from "./HostNotice";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
// A display face skins can pick ("font-display": "var(--font-cinzel)"). Not
// preloaded: a browser fetches it only on a page that uses it.
const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-cinzel",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: en_US["site.name"] ?? "",
    template: `%s · ${en_US["site.name"]}`,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} ${cinzel.variable}`}
    >
      <head>
        <style>{siteCss}</style>
      </head>
      <body className="min-h-dvh bg-bg font-body text-text antialiased">
        {children}
        {env.VERCEL ? <HostNotice /> : null}
      </body>
    </html>
  );
}
