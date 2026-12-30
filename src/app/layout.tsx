import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import OfflineBanner from "@/components/app/offline-banner";

export const metadata: Metadata = {
  title: {
    default: "ShopLedger",
    template: "%s | ShopLedger",
  },
  description: "Simple product catalogue and daily sales records for small shops.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#5a3a6e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <OfflineBanner />
        {children}
      </body>
    </html>
  );
}
