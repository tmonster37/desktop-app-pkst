import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MAIN Smart Parking",
    short_name: "MAIN Parking",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icons/parking-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/parking-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
