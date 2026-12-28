import type { Page } from "@playwright/test";
import { allocate, minorToInput, toMinor } from "../src/blocks/expense-lib";
import { expect, settle, test } from "./helpers";

const go = (page: Page, id: string) =>
  page.goto(`/gallery.html?theme=dark#/blocks/${id}`);
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
const next = (page: Page) => button(page, "Next »").click();

/** Fills the first step. */
const fillDetails = async (page: Page, amount: string, text = "Zz") => {
  await page.getByRole("textbox", { name: "Amount" }).fill(amount);
  await page.getByRole("textbox", { name: "Description" }).fill(text);
};
const openSplit = async (page: Page, amount: string) => {
  await go(page, "add-expense");
  await fillDetails(page, amount);
  await next(page);
  await expect(page.getByText("Who paid?")).toBeVisible();
  await next(page);
  await expect(page.getByText("Split by?")).toBeVisible();
};
/** Cents from every "$1,234.56" under a person's name. */
const rowCents = async (page: Page) => {
  const texts = await page
    .locator('[data-slot="section"] [data-slot="cell-description"]')
    .allTextContents();
  return texts
    .map((text) => /\$([\d,]+\.\d\d)/.exec(text)?.[1])
    .filter((amount) => amount !== undefined)
    .map((amount) => Math.round(Number(amount.replaceAll(",", "")) * 100));
};
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

test("allocate always adds up, and is fair to one cent", () => {
  let seed = 7;
  const random = (max: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % max;
  };
  for (let i = 0; i < 5000; i++) {
    const total = i % 5 === 0 ? 999_999_999_999 - random(1000) : random(1e6);
    const weights = Array.from({ length: 1 + random(8) }, () => random(100));
    const all = sum(weights);
    const parts = allocate(total, weights);
    expect(sum(parts)).toBe(all > 0 ? total : 0);
    if (all === 0) continue;
    weights.forEach((weight, index) =>
      expect(
        Math.abs((parts[index] ?? 0) - (total * weight) / all)
      ).toBeLessThan(1.001)
    );
  }
});

test("typed amounts survive the trip to cents and back", () => {
  const cents = Array.from({ length: 20_000 }, (_, index) => index);
  expect(cents.map((n) => toMinor(minorToInput(n, "SGD"), "SGD"))).toEqual(
    cents
  );
});

test("missing details are reported and focused", async ({ page }) => {
  await go(page, "add-expense");
  const amount = page.getByRole("textbox", { name: "Amount" });
  await expect(amount).toBeFocused();
  await next(page);
  await expect(page.getByText("An amount is required")).toBeVisible();
  await expect(page.getByText("A Description is required")).toBeVisible();
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAccessibleDescription("An amount is required");
  await amount.fill("5");
  await next(page);
  await expect(page.getByText("An amount is required")).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Description" })
  ).toBeFocused();
});

test("currency change rounds, converts and applies", async ({ page }) => {
  await go(page, "add-expense");
  const amount = page.getByRole("textbox", { name: "Amount" });
  await amount.fill("100.50");
  await button(page, /Singapore Dollar/).click();
  const drawer = page.getByRole("dialog", { name: "Choose Currency" });
  await drawer.getByRole("searchbox").fill("nothing");
  await expect(drawer.getByText("No currency found")).toBeVisible();
  await drawer.getByRole("searchbox").fill("yen");
  await drawer.getByRole("button", { name: /Japanese Yen/ }).click();
  await expect(drawer).toHaveCount(0);
  await expect(amount).toHaveValue("101");
  await amount.fill("5000");
  await expect(page.getByText("≈ 43.00 SGD")).toBeVisible();
  await button(page, "Apply SGD").click();
  await expect(amount).toHaveValue("43.00");
  await expect(button(page, "Apply SGD")).toHaveCount(0);
});

test("the longest amount is fully visible on a small phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await go(page, "add-expense");
  const amount = page.getByRole("textbox", { name: "Amount" });
  await amount.fill("9999999999.99");
  const hidden = await amount.evaluate(
    (element) => element.scrollWidth - element.clientWidth
  );
  expect(hidden).toBeLessThanOrEqual(0);
});

test("a category is picked, changed and cleared", async ({ page }) => {
  await go(page, "add-expense");
  await fillDetails(page, "12", "Ramen supper");
  const drawer = page.getByRole("dialog", { name: "Pick a category" });
  await button(page, "Pick a category").click();
  await drawer.getByRole("button", { name: "Food" }).click();
  await expect(drawer).toHaveCount(0);
  await button(page, "Food").click();
  await expect(drawer).toHaveCount(1);
  await expect(drawer.getByRole("button", { name: "Food" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await drawer.getByRole("button", { name: "Fun" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(button(page, "Fun")).toBeVisible();
  await button(page, "Clear category").press("Enter");
  await expect(button(page, "Pick a category")).toBeFocused();
});

test("repeat: weekly, custom, end date and its error", async ({ page }) => {
  await go(page, "add-expense");
  await fillDetails(page, "12");
  await page.getByLabel("Transaction Date").fill("2026-12-14");
  await button(page, /^Repeat/).click();
  const drawer = page.getByRole("dialog", { name: "Repeat" });
  await drawer.getByRole("button", { name: "Weekly" }).click();
  await expect(drawer.getByRole("checkbox", { name: "Monday" })).toBeChecked();
  await drawer.getByRole("checkbox", { name: "Monday" }).click();
  await expect(drawer.getByRole("button", { name: "Done" })).toBeDisabled();
  await drawer.getByText("Thursday").click();
  await drawer.getByRole("button", { name: "Done" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(button(page, "Every Thu")).toBeVisible();

  await page.getByLabel("End Date", { exact: true }).fill("2026-12-15");
  await expect(
    page.getByText(/End date must be on or after 17 Dec 2026/)
  ).toBeVisible();
  await button(page, "Clear End Date").click();
  await expect(page.getByText(/End date must be/)).toHaveCount(0);

  await button(page, /^Repeat/).click();
  await drawer.getByRole("button", { name: "Custom…" }).click();
  await drawer.getByRole("combobox", { name: "Interval" }).click();
  await page.getByRole("option", { name: "3", exact: true }).click();
  await expect(
    drawer.getByRole("combobox", { name: "Frequency" })
  ).toContainText("weeks");
  await drawer.getByRole("button", { name: "Monday" }).click();
  await drawer.getByRole("button", { name: "Done" }).click();
  await expect(button(page, "Every 3 weeks Mon, Thu")).toBeVisible();
});

test("equal split adds up to the total", async ({ page }) => {
  await openSplit(page, "100.01");
  await expect.poll(() => rowCents(page)).toEqual([2501, 2500, 2500, 2500]);
  await expect(page.getByText("$25.00 or $25.01")).toBeVisible();
  await page.getByText("@jamie_example").click();
  await expect.poll(() => rowCents(page)).toEqual([3334, 3334, 3333]);
  const everyone = page.getByRole("checkbox", { name: "Select all members" });
  await everyone.click();
  await everyone.click();
  await expect(page.getByText("No participants selected")).toBeVisible();
  await button(page, "Save 🚀").click();
  await expect(page.getByRole("alert")).toHaveText(
    "At least one participant required"
  );
});

test("shares split adds up, by taps and by typing", async ({ page }) => {
  await openSplit(page, "100.01");
  await page.getByRole("radio", { name: /Shares/ }).click();
  await button(page, "Add You").click();
  await button(page, "Add Alex Carter").press("Enter");
  const alex = page.getByRole("textbox", { name: "Shares for Alex Carter" });
  await alex.fill("");
  await expect(alex).toHaveValue("");
  await alex.pressSequentially("12");
  await expect(alex).toHaveValue("12");
  await expect.poll(async () => sum(await rowCents(page))).toBe(10001);
  await alex.press("Enter");
  // Enter in a field must not save the expense.
  await expect(button(page, "Save 🚀")).toBeEnabled();
  await button(page, "Details").click();
  const drawer = page.getByRole("dialog", { name: "Split configuration" });
  await expect(drawer.getByText("13 total shares")).toBeVisible();
  await drawer.getByRole("button", { name: "Close" }).click();
  await expect(drawer).toHaveCount(0);

  // Down to no shares: the stepper turns into "Add" and keeps the focus.
  await page
    .getByRole("group", { name: "Shares for You" })
    .getByRole("button", { name: "Decrease" })
    .press("Enter");
  await expect(button(page, "Add You")).toBeVisible();
  await expect.poll(() => rowCents(page)).toEqual([10001]);
});

test("exact split only saves when it adds up", async ({ page }) => {
  await openSplit(page, "100.01");
  await page.getByRole("radio", { name: /Exact/ }).click();
  const drawer = page.getByRole("dialog", { name: "Participants" });
  await drawer.getByRole("button", { name: "You" }).click();
  await drawer.getByRole("button", { name: "Alex Carter" }).click();
  await drawer.getByRole("button", { name: /Done/ }).click();
  await expect(drawer).toHaveCount(0);

  const you = page.getByRole("textbox", { name: "Amount for You" });
  const alex = page.getByRole("textbox", { name: "Amount for Alex Carter" });
  await you.fill("60");
  await expect(page.getByText("$40.01 remaining")).toBeVisible();
  await button(page, "Next person").click();
  await expect(alex).toBeFocused();
  await alex.pressSequentially("40.02");
  await expect(page.getByText("$0.01 excess")).toBeVisible();
  await button(page, "Save 🚀").click();
  await expect(page.getByRole("alert")).toHaveText(
    "Amounts must add up to $100.01"
  );
  await alex.fill("40.01");
  await button(page, "Hide keyboard").click();
  await expect(page.getByText("Amounts balanced")).toBeVisible();

  // Changing the mode now loses work, so it asks first.
  await page.getByRole("radio", { name: /Equal/ }).click();
  const alert = page.getByRole("alertdialog");
  await alert.getByRole("button", { name: "Cancel" }).click();
  await expect(alert).toHaveCount(0);
  await expect(you).toHaveValue("60");
  await button(page, "Save 🚀").click();
  await expect(page.getByText("Expense added")).toBeVisible();
});

test("add an expense with the keyboard only", async ({ page, browserName }) => {
  // Safari skips buttons on Tab unless Option is held.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const tabTo = async (name: string | RegExp, role: "button" | "textbox") => {
    const target = page.getByRole(role, { name });
    await expect(target).toBeVisible();
    for (let i = 0; i < 30; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press(tab);
    }
    await expect(target).toBeFocused();
  };
  await go(page, "add-expense");
  await expect(page.getByRole("textbox", { name: "Amount" })).toBeFocused();
  await page.keyboard.type("10");
  await tabTo("Description", "textbox");
  await page.keyboard.type("Zz");
  await tabTo("Next »", "button");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("group", { name: "Step 2 of 3: Paid by" })
  ).toBeFocused();
  await tabTo("Next »", "button");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("group", { name: "Step 3 of 3: Split Mode" })
  ).toBeFocused();
  await page.keyboard.press(tab);
  await expect(page.getByRole("radio", { name: /Equal/ })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const drawer = page.getByRole("dialog", { name: "Participants" });
  await expect(drawer).toBeVisible();
  await settle(page);
  for (const name of ["Sam Wilson", "Jamie Lee"]) {
    await tabTo(name, "button");
    await page.keyboard.press("Space");
  }
  await tabTo(/Done/, "button");
  await page.keyboard.press("Enter");
  await expect(drawer).toHaveCount(0);

  await tabTo("Amount for Sam Wilson", "textbox");
  await page.keyboard.type("3.35");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Amount for Jamie Lee" })
  ).toBeFocused();
  await page.keyboard.type("6.65");
  await tabTo("Save 🚀", "button");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Expense added")).toBeVisible();
});

test("edit an expense split by exact amounts", async ({ page }) => {
  await go(page, "edit-expense");
  await expect(page.getByRole("textbox", { name: "Amount" })).toHaveValue(
    "98.00"
  );
  await next(page);
  await expect(page.getByRole("radio", { name: /Alex/ })).toBeChecked();
  await button(page, "Hide 3 members").click();
  await expect(page.getByRole("radio")).toHaveCount(1);
  await next(page);
  await expect.poll(() => rowCents(page)).toEqual([2450, 2450, 2450, 2450]);
  await button(page, "« Back").click();
  await expect(page.getByText("Who paid?")).toBeVisible();
  await next(page);
  await button(page, "Update 🚀").click();
  await expect(page.getByText("Expense updated")).toBeVisible();
});

test("record a payment", async ({ page }) => {
  await go(page, "record-payment");
  await fillDetails(page, "20", "Concert tickets");
  await page.getByRole("textbox", { name: "Amount" }).press("Enter");
  await expect(page.getByText("Paid to?")).toBeVisible();
  await button(page, "Record payment").click();
  await expect(page.getByText(/Pick a member first/)).toBeVisible();
  await page.getByRole("tab", { name: "I received" }).click();
  await expect(
    page.getByRole("radiogroup", { name: "Received from?" })
  ).toBeVisible();
  await page.getByText("@sam_example").click();
  await expect(page.getByRole("radio", { name: /Sam/ })).toBeChecked();
  // BUG: by label, because the button is hidden from the accessibility tree.
  await page.getByLabel("Dismiss").click();
  await button(page, "Record payment").click();
  await expect(page.getByText("Payment recorded")).toBeVisible();
});

test("edit and delete a recurring expense", async ({ page }) => {
  await go(page, "recurring");
  await button(page, /Shared photo storage/).click();
  const details = page.getByRole("dialog", { name: "Recurring" });
  await expect(details.getByText("$3.22")).toHaveCount(2);
  await expect(details.getByText("$3.23")).toHaveCount(2);
  await details.getByRole("button", { name: "Edit" }).click();
  await expect(details).toHaveCount(0);
  await expect(button(page, "Save")).toBeDisabled();
  await button(page, /^Repeat/).click();
  const picker = page.getByRole("dialog", { name: "Repeat" });
  await picker.getByRole("button", { name: "Never" }).click();
  await expect(page.getByText(/delete it/)).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await expect(picker).toHaveCount(0);
  await button(page, /^Repeat/).click();
  await picker.getByRole("button", { name: "Daily" }).click();
  await expect(picker).toHaveCount(0);
  await button(page, "Save").click();
  await expect(page.getByText("Schedule updated")).toBeVisible();
  await expect(button(page, /Shared photo storage.*Daily/)).toBeVisible();

  await button(page, /Convenience store/).click();
  await expect(details.getByText("Split by shares")).toBeVisible();
  // 3 of the 6 shares of ¥2,400.
  await expect(details.getByText("¥1,200")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);

  await button(page, /Luggage lockers/).click();
  await details.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Recurring expense deleted")).toBeVisible();
  await expect(details).toHaveCount(0);
  await expect(button(page, /Luggage lockers/)).toHaveCount(0);
});
