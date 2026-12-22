import { expect, test, vi } from "vitest";
import robots from "@/app/robots";

// The font loader only works inside Next.js, so stand in for it here.
vi.mock("next/font/google", () => ({ Inter: () => ({ variable: "font-inter" }) }));
import nextConfig from "@/next.config";
import { metadata } from "@/app/layout";

test("robots.txt blocks every crawler from every page", () => {
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
});

test("every response asks search engines not to index it", async () => {
  const rules = (await nextConfig.headers?.()) ?? [];
  const all = rules.find((r) => r.source === "/:path*");
  expect(all?.headers).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
});

test("every page carries a noindex tag", () => {
  expect(metadata.robots).toEqual({ index: false, follow: false });
});
