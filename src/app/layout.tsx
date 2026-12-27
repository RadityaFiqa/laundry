import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { ApiProvider } from "@/shared/api/provider";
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
export const viewport: Viewport = { themeColor: "#F5F7FA" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page gets its own nonce, so none can be made in advance.
  await connection();
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="font-sans antialiased">
        <ApiProvider>{children}</ApiProvider>
      </body>
    </html>
  );
}
