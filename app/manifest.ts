import type { MetadataRoute } from "next";
import { withBasePath } from "@/lib/utils";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const root = withBasePath("/") || "/";
  const icon192 = withBasePath("/icon-192.png");
  const icon512 = withBasePath("/icon-512.png");

  return {
    name: "Novels Reader",
    short_name: "Novels Reader",
    description:
      "Material 3 Expressive light novel & book metadata database with an offline local browser reader.",
    start_url: root,
    scope: root,
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0b0d12",
    theme_color: "#14151b",
    categories: ["books", "productivity", "entertainment"],
    icons: [
      { src: icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icon192, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: icon512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icon512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "My Library",
        short_name: "Library",
        url: withBasePath("/library/"),
        icons: [{ src: icon192, sizes: "192x192" }],
      },
      {
        name: "Local Reader",
        short_name: "Reader",
        url: withBasePath("/epub/"),
        icons: [{ src: icon192, sizes: "192x192" }],
      },
    ],
  };
}
