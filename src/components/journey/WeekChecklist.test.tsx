import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { WEEK_TASKS } from "@/lib/journey";

import { WeekChecklist } from "./WeekChecklist";

const TOTAL_COUNT = WEEK_TASKS.length;
const INITIAL_DONE_COUNT = WEEK_TASKS.filter((task) => task.done).length;

function toPercent(count: number): number {
  return Math.round((count / TOTAL_COUNT) * 100);
}

describe("WeekChecklist", () => {
  it("should render one checkbox per task with the initial progress", () => {
    render(<WeekChecklist />);

    expect(screen.getAllByRole("checkbox")).toHaveLength(TOTAL_COUNT);
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      String(toPercent(INITIAL_DONE_COUNT)),
    );
  });

  it("should update progress when a pending task is checked", async () => {
    const user = userEvent.setup();
    const pendingTask = WEEK_TASKS.find((task) => !task.done);
    if (!pendingTask) {
      throw new Error("测试需要至少一个未完成任务");
    }

    render(<WeekChecklist />);
    const checkbox = screen.getByRole("checkbox", { name: pendingTask.label });
    await user.click(checkbox);

    expect(checkbox).toBeChecked();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      String(toPercent(INITIAL_DONE_COUNT + 1)),
    );
  });
});
