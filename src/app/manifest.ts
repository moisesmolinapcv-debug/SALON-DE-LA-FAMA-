import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Salón de la Fama",
    short_name: "Salón Fama",
    description: "La trivia de la pelota venezolana.",
    lang: "es-VE",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0e1b31",
    theme_color: "#13233e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
