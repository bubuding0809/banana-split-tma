import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SimplifyDebtsDrawer from "./SimplifyDebtsDrawer";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));

afterEach(cleanup);

it("explains, and simplifies only when asked to", async () => {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <SimplifyDebtsDrawer
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />
  );
  expect(await screen.findByText(/Alex owes you/)).toBeDefined();
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Simplify debts" }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
