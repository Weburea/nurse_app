import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// "server-only" stops server code reaching the browser. Tests run on the server anyway.
vi.mock("server-only", () => ({}));

// Remove what each test rendered, so tests cannot see each other's output.
afterEach(() => {
  cleanup();
});
