import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

describe("HomePage", () => {
  it("should render the hero heading plus checklist and capability sections", () => {
    render(<HomePage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("账号问题答得准");
    expect(screen.getByRole("heading", { name: "接入清单" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "能力路线" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });
});
