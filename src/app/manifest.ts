import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShopLedger",
    short_name: "ShopLedger",
    description:
      "Simple product catalogue and daily sales records for small shops.",
    start_url: "/app",
    display: "standalone",
    background_color: "#f3ead9",
    theme_color: "#5a3a6e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
