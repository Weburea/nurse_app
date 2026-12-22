import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Remove what each test rendered, so tests cannot see each other's output.
afterEach(() => {
  cleanup();
});
