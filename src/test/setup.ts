import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// vitest 未开 globals，Testing Library 不会自动注册清理，这里手动接上
afterEach(() => {
  cleanup();
});
