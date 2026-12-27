import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ApiProvider } from "@/shared/api/provider";
import { THEME_COOKIE, themeSchema } from "@/shared/lib/theme";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
});

export const metadata: Metadata = {
  title: "LaundryKu",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
const LIGHT = "#f5f7fa";
const DARK = "#0e1622";

/** What this phone chose, or undefined to follow the system. */
const chosenTheme = async () =>
  themeSchema.safeParse((await cookies()).get(THEME_COOKIE)?.value).data;

export async function generateViewport(): Promise<Viewport> {
  const theme = await chosenTheme();
  if (theme) return { themeColor: theme === "dark" ? DARK : LIGHT };
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: LIGHT },
      { media: "(prefers-color-scheme: dark)", color: DARK },
    ],
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the cookie also keeps pages from being made in advance: each needs its own nonce.
  const theme = await chosenTheme();
  return (
    <html lang="id" className={jakarta.variable} data-theme={theme}>
      <body className="font-sans antialiased">
        <ApiProvider>{children}</ApiProvider>
      </body>
    </html>
  );
}
