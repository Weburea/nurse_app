import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BottomNav, TopNav } from "@/components/app-nav";
import { isActive } from "@/components/nav-items";

let pathname = "/today";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

describe("isActive", () => {
  test("matches the screen and the screens inside it", () => {
    expect(isActive("/people", "/people")).toBe(true);
    expect(isActive("/people/123", "/people")).toBe(true);
    expect(isActive("/peoplex", "/people")).toBe(false);
    expect(isActive("/today", "/people")).toBe(false);
  });
});

describe("menus", () => {
  beforeEach(() => {
    pathname = "/today";
  });

  test.each([
    ["bottom", BottomNav],
    ["top", TopNav],
  ])("%s menu lists the five screens in order", (_name, Nav) => {
    render(<Nav />);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Today", "People", "New visit", "Reports", "More"]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/today",
      "/people",
      "/visits/new",
      "/reports",
      "/more",
    ]);
  });

  test("marks only the open screen as current", () => {
    pathname = "/reports";
    render(<BottomNav />);
    const current = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.textContent)).toEqual(["Reports"]);
  });

  test("marks New visit as current on the new visit screen", () => {
    pathname = "/visits/new";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: "New visit" }).getAttribute("aria-current")).toBe("page");
  });
});
