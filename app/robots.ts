import type { MetadataRoute } from "next";

// A private school tool: ask every search engine to stay out.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
