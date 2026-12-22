import type { MetadataRoute } from "next";
import { APP_NAME } from "@/components/ui/logo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "School Nurse App",
    short_name: APP_NAME,
    description: "Log visits, check back on people and print reports.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F7FA",
    theme_color: "#F4F7FA",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
