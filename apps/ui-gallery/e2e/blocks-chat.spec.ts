import type { Page } from "@playwright/test";
import { expect, settle, test } from "./helpers";

const openBlock = async (page: Page, id: string) => {
  await page.goto(`/gallery.html?theme=dark#/blocks/${id}`);
  await expect(page.locator("[data-screen]")).toBeVisible();
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
const openTransactions = async (page: Page) => {
  await openBlock(page, "group");
  await page.getByRole("tab", { name: "Transactions" }).click();
};

test("home: settling everything with someone removes them from debts", async ({
  page,
}) => {
  await openBlock(page, "home");
  await expect(
    page.getByRole("img", { name: "You owe 63.20, you are owed 94.00" })
  ).toBeVisible();
  await button(page, /You owe Sam Wilson \$38\.20/).click();
  const drawer = page.getByRole("dialog", { name: "Settle Debts?" });
  await expect(drawer.getByText("or $114.90")).toBeVisible();
  await drawer.getByRole("button", { name: "Settle All" }).click();
  await expect(page.getByText("Settled all with Sam")).toBeVisible();
  await expect(button(page, /Sam Wilson/)).toHaveCount(0);
  await expect(
    page.getByRole("img", { name: "You owe 25.00, you are owed 94.00" })
  ).toBeVisible();
});

test("home: a nudge starts a countdown", async ({ page }) => {
  await openBlock(page, "home");
  await button(page, /Jamie Lee owes you/).click();
  await button(page, /^Nudge/).click();
  await expect(page.getByText("Reminder sent 👋")).toBeVisible();
  await button(page, /⏳ 23:59/).click();
  await expect(page.getByText(/Already nudged/)).toBeVisible();
});

test("group: pay one currency from a nested drawer", async ({ page }) => {
  await openBlock(page, "group");
  await button(page, /You owe Alex/).click();
  await button(page, /Singapore Dollar/).click();
  const pay = page.getByRole("dialog", { name: "You owe" });
  await expect(pay.getByText("$6.80")).toBeVisible();
  await settle(page);
  await pay.getByRole("button", { name: "Settled" }).click();
  await expect(page.getByText("Settled with Alex")).toBeVisible();
  const list = page.getByRole("dialog", { name: "Settle Debts?" });
  await expect(list.getByText("Singapore Dollar")).toHaveCount(0);
  await expect(list.getByText("Japanese Yen")).toBeVisible();
});

test("group: move a debt, two drawers and an alert deep", async ({ page }) => {
  await openBlock(page, "group");
  await button(page, /Jamie owes you/).click();
  await button(page, /Singapore Dollar/).click();
  await button(page, "Move to another group").click();
  await button(page, /Flat 12B/).click();
  const alert = page.getByRole("alertdialog", { name: "Move this debt?" });
  await expect(alert).toContainText("from “Japan Trip” to “Flat 12B”");
  await alert.getByRole("button", { name: "Move" }).click();
  await expect(page.getByText("Moved $20.30 to Flat 12B")).toBeVisible();
});

test("group: simplify debts asks first", async ({ page }) => {
  await openBlock(page, "group");
  const toggle = page.getByRole("switch", { name: "Simplify debts" });
  await toggle.click();
  await button(page, "Cancel").click();
  await expect(toggle).not.toBeChecked();
  await page.getByText("Combine debts to simplify payments").click();
  await button(page, "OK").click();
  await expect(toggle).toBeChecked();
});

test("group: convert a currency", async ({ page }) => {
  await openBlock(page, "group");
  await button(page, "Convert currencies").click();
  await button(page, "Convert all JPY").click();
  await button(page, /US Dollar/).click();
  await button(page, "Convert").last().click();
  await expect(page.getByText("Converted 3 expenses")).toBeVisible();
  await expect(button(page, /Convert currencies/)).toContainText("🇺🇸");
});

test("transactions: only rows near the screen are mounted, with separators", async ({
  page,
}) => {
  await openTransactions(page);
  const rows = page.locator("[data-tx]");
  await expect(rows.first()).toContainText("Ramen dinner");
  await expect(page.getByText("Travel insurance")).toHaveCount(0);
  const lines = await rows.evaluateAll((cells) =>
    cells.map((cell) => getComputedStyle(cell, "::before").content !== "none")
  );
  expect(lines.length).toBeGreaterThan(2);
  expect(lines[0]).toBe(false);
  expect(lines.slice(1).every(Boolean)).toBe(true);
  const fits = await rows.evaluateAll((cells) =>
    cells.every((cell) => cell.scrollHeight <= cell.clientHeight)
  );
  expect(fits).toBe(true);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.getByText("Travel insurance")).toBeVisible();
  await expect(button(page, /damage summary/)).toContainText("Nov 2026");
});

test("transactions: delete an expense", async ({ page }) => {
  await openTransactions(page);
  await button(page, /Ramen dinner/).click();
  const drawer = page.getByRole("dialog", { name: "Expense" });
  await expect(drawer.getByText("Your share")).toBeVisible();
  // Your share, and one for each person.
  await expect(drawer.getByText("$24.50")).toHaveCount(5);
  await drawer.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Expense deleted")).toBeVisible();
  await expect(button(page, /Ramen dinner/)).toHaveCount(0);
});

test("transactions: filters, sorting and jump to date", async ({ page }) => {
  await openTransactions(page);
  await button(page, /^Filters/).click();
  await button(page, /Sort options/).click();
  await page.getByRole("radio", { name: "Oldest first" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-tx]").first()).toContainText(
    "Travel insurance"
  );
  await button(page, /^Filters: .*oldest first/).click();
  await button(page, "Jump to date").click();
  await button(page, /December 2026/).click();
  await button(page, "Mon, Dec 14").click();
  await expect(page.locator("[data-flash]").first()).toBeInViewport();
  await expect(button(page, /Ramen dinner/)).toBeInViewport();
});

test("transactions: spending by category", async ({ page }) => {
  await openTransactions(page);
  await button(page, /damage summary/).click();
  const drawer = page.getByRole("dialog", { name: "Dec 2026" });
  await expect(drawer.getByText("$192.11")).toBeVisible();
  await drawer.getByRole("button", { name: "Coffee" }).click();
  await expect(drawer.getByText("$6.40").first()).toBeVisible();
  await expect(drawer.getByText("Transport")).toHaveCount(0);
  await drawer.getByRole("button", { name: "Clear 1 category" }).click();
  await drawer.getByRole("combobox", { name: "Month" }).click();
  await page.getByRole("option", { name: "Nov 2026" }).click();
  await button(page, "Close").click();
  await expect(
    page.getByRole("heading", { name: "November 2026" })
  ).toBeInViewport();
});

test("phone request goes back after sharing", async ({ page }) => {
  await openBlock(page, "phone-request");
  await button(page, "Share Phone Number").click();
  await expect(page.getByText("Requesting contact info...")).toBeVisible();
  await expect(page.getByText("Phone number shared")).toBeVisible();
});
