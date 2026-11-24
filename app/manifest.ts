import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Novels Reader",
    short_name: "Novels Reader",
    description:
      "Material 3 Expressive light novel & book metadata database with an offline local browser reader.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0b0d12",
    theme_color: "#14151b",
    categories: ["books", "productivity", "entertainment"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "My Library",
        short_name: "Library",
        url: "/library",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Local Reader",
        short_name: "Reader",
        url: "/epub",
        icons: [{ src: "/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
