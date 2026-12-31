import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/components/providers/AuthProvider";

import HomePage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("HomePage", () => {
  it("should render the hero heading plus checklist and capability sections", () => {
    render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("账号问题答得准");
    expect(screen.getByRole("heading", { name: "接入清单" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "能力路线" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });
});
