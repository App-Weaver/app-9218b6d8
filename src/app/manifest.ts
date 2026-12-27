import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tinsel Sketch — Christmas Party Drawing Game",
    short_name: "Tinsel Sketch",
    description:
      "Festive Jackbox-style Christmas Telestrations multiplayer party game with Polaroid reveals.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#092A20",
    theme_color: "#0D3B2E",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
