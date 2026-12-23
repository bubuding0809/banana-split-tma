import type { Page } from "@playwright/test";
import { expect, settle, test } from "./helpers";

const go = (page: Page, id: string, query = "") =>
  page.goto(`/gallery.html?theme=dark${query}#/blocks/${id}`);
const sheet = (page: Page) =>
  page.getByRole("dialog", { name: "Snapshot Details" });
const cents = (text: string) =>
  Math.round(Number(text.replace(/[^\d.]/g, "")) * 100);

test("list, details, charts, and back to the details", async ({ page }) => {
  await go(page, "snapshots");
  await page.getByRole("button", { name: /^Japan Trip/ }).click();
  await expect(sheet(page)).toContainText("18 Expenses");
  await settle(page);
  await sheet(page).getByRole("button", { name: "Charts" }).click();
  await expect(page.getByRole("heading", { name: "Japan Trip" })).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(sheet(page)).toBeVisible();
});

test("chart totals add up and bars show details", async ({ page }) => {
  await go(page, "snapshot");
  for (const [tab, chart] of [
    ["Category", "Your share by category"],
    ["Date", "Your share by date"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    const bars = page.getByRole("group", { name: chart }).getByRole("button");
    const values = await bars.evaluateAll((all) =>
      all.map((bar) => bar.getAttribute("aria-label")?.split(", ")[1] ?? "")
    );
    expect(values.map(cents).reduce((a, b) => a + b, 0)).toBe(50690);
  }

  await page.getByRole("tab", { name: "Category" }).click();
  await page.getByRole("button", { name: "🏨 Stay, $184.00" }).click();
  await expect(page.getByRole("dialog", { name: "🏨 Stay" })).toContainText(
    "2 expenses · 36% of total"
  );
  // One tap moves to another bar.
  await page.getByRole("button", { name: "☕ Coffee, $13.60" }).click();
  await expect(page.getByRole("dialog", { name: "☕ Coffee" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "🏨 Stay" })).toHaveCount(0);
});

test("create validates, then adds to the list", async ({ page }) => {
  await go(page, "snapshots");
  await page.getByRole("button", { name: "Add Snapshots" }).click();
  const submit = page.getByRole("button", { name: "Create Snapshot" });
  await submit.click();
  await expect(page.getByText("Title is required")).toBeVisible();
  await expect(page.getByText(/^Select at least one expense/)).toBeVisible();

  const title = page.getByRole("textbox", {
    name: "Give your snapshot a title",
  });
  await expect(title).toHaveAccessibleDescription("Title is required");
  await title.fill("Two dinners");
  await page.getByRole("checkbox", { name: "Ramen dinner" }).click();
  // The whole row is the target, not only the circle.
  await page.getByText("Sushi lunch").click();
  await expect(
    page.getByRole("checkbox", { name: "Sushi lunch" })
  ).toBeChecked();
  await submit.click();
  await expect(
    page.getByRole("button", { name: /^Two dinners.*\$57\.50/ })
  ).toBeVisible();
});

test("select all and clear all", async ({ page }) => {
  await go(page, "create-snapshot");
  const all = page.getByRole("checkbox", { name: "Select all expenses" });
  const checked = page.getByRole("checkbox", { checked: true });
  await all.click();
  await expect(checked).toHaveCount(24);
  await all.click();
  await expect(checked).toHaveCount(0);
});

test("jump to date scrolls to the day and highlights it", async ({ page }) => {
  await go(page, "create-snapshot");
  await page.getByRole("button", { name: "Jump to date" }).click();
  await settle(page);
  await page.getByRole("button", { name: "October 2026, 1 dates" }).click();
  await page.getByRole("menuitem", { name: "28 Oct 2026" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const row = page.locator('[data-day="2026-10-28"]');
  await expect(row).toHaveAttribute("data-lit", "true");
  await expect(row).toBeInViewport();
});

test("edit updates the snapshot", async ({ page }) => {
  await go(page, "snapshots");
  await page.getByRole("button", { name: /^Theme park day/ }).click();
  await settle(page);
  await sheet(page).getByRole("button", { name: "Edit" }).click();
  await page.getByRole("checkbox", { name: "Laundry" }).click();
  await page.getByRole("button", { name: "Update Snapshot" }).click();
  await expect(
    page.getByRole("button", { name: /^Theme park day.*\$97\.00.*2 Expenses/ })
  ).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
});

test("share and delete ask first", async ({ page }) => {
  await go(page, "snapshots");
  const row = page.getByRole("button", { name: /^Before we flew/ });
  await row.click();
  await settle(page);
  await sheet(page).getByRole("button", { name: "Share" }).click();
  await page
    .getByRole("alertdialog", { name: "Share Snapshot" })
    .getByRole("button", { name: "Share" })
    .click();
  await expect(page.getByText("Snapshot shared successfully!")).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);

  await row.click();
  await settle(page);
  const remove = sheet(page).getByRole("button", { name: "Delete" });
  const alert = page.getByRole("alertdialog", { name: "Delete Snapshot?" });
  await remove.click();
  await alert.getByRole("button", { name: "Cancel" }).click();
  await expect(alert).toHaveCount(0);
  await remove.click();
  await alert.getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
});

test("empty states", async ({ page }) => {
  await go(page, "snapshots", "&empty");
  await page.getByRole("button", { name: "Add Snapshot" }).click();
  await expect(page.getByText("No expenses found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Expense" })).toBeVisible();
});
