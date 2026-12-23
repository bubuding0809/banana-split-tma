import type { Page } from "@playwright/test";
import { box, expect, settle, test } from "./helpers";

const go = async (page: Page, id: string, query = "") => {
  await page.goto(`/gallery.html?theme=dark${query}#/blocks/${id}`);
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const back = (page: Page) => button(page, "Back").click();
const tile = (page: Page, title: string) =>
  page.getByRole("button", { name: new RegExp(`^${title}, \\d+ of`) });
/** Titles in one zone, in order. */
const tiles = (page: Page, zone: "visible" | "hidden") =>
  page
    .getByRole("button", { name: new RegExp(`, ${zone}\\. Use arrow`) })
    .evaluateAll((all) =>
      all.map((el) => el.getAttribute("aria-label")?.split(",")[0])
    );

test("the hub shows changes made on sub pages", async ({ page }) => {
  await go(page, "settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Japan Trip"
  );

  await button(page, /^Currency/).click();
  await button(page, /^Japanese Yen/).click();
  await back(page);
  await expect(button(page, /^Currency/)).toContainText("JPY");

  await button(page, /^Event alerts/).click();
  await page.getByRole("switch", { name: "Expense updated" }).click();
  await expect(
    page.getByRole("switch", { name: "Expense updated" })
  ).toBeChecked();
  await back(page);
  await expect(button(page, /^Event alerts/)).toContainText("4 on");

  await button(page, /^AI assistant/).click();
  // The whole row is the label.
  await page.locator("label", { hasText: "AI assistant" }).click();
  await back(page);
  await expect(button(page, /^AI assistant/)).toContainText("Off");
});

test("the private chat shows no group settings", async ({ page }) => {
  await go(page, "settings", "&private=1");
  await expect(page.getByText("Personal chat")).toBeVisible();
  await expect(button(page, /^Members/)).toHaveCount(0);
  await expect(button(page, /^Categories/)).toBeVisible();
});

test("removes a settled member and blocks one with balances", async ({
  page,
}) => {
  await go(page, "settings-members");
  await button(page, "Remove Sam Wilson").click();
  const sam = page.getByRole("dialog", { name: "Remove Sam?" });
  await expect(sam.getByText("Sam has outstanding balances")).toBeVisible();
  await expect(sam.getByText("$66.60")).toBeVisible();
  await sam.getByRole("button", { name: "Cancel" }).click();
  await expect(sam).toBeHidden();

  await button(page, "Remove Jamie Lee").click();
  await button(page, "Remove from group").click();
  await expect(page.getByText("Jamie Lee removed")).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Remove Jamie?" })
  ).toBeHidden();
  await expect(page.getByRole("heading", { name: "3 members" })).toBeVisible();
});

test("add member explains the steps", async ({ page }) => {
  await go(page, "settings-members");
  await button(page, "Add Member").click();
  const drawer = page.getByRole("dialog", { name: "Add members" });
  await expect(drawer.getByRole("listitem")).toHaveCount(3);
  await drawer.getByRole("button", { name: "Let's go" }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByText("This opens the bot chat")).toBeVisible();
});

test("creates, edits and deletes a category", async ({ page }) => {
  await go(page, "settings-categories");
  await button(page, "Create custom category").click();
  await button(page, "Create").click();
  await expect(page.getByText("Name is required")).toBeVisible();
  const name = page.getByRole("textbox", { name: "Name" });
  await expect(name).toHaveAttribute("aria-invalid", "true");

  // Typing suggests an emoji until one is picked.
  await name.fill("Pizza night");
  await expect(button(page, "🍕")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Things" }).click();
  await button(page, "🧾").click();
  await name.fill("Coffee");
  await expect(button(page, "🧾")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Create").click();

  await button(page, "Coffee").click();
  await name.fill("Receipts");
  await button(page, "Save").click();

  await button(page, "Receipts").click();
  await button(page, "Delete category").click();
  const alert = page.getByRole("alertdialog", {
    name: 'Delete "🧾 Receipts"?',
  });
  await alert.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Category deleted")).toBeVisible();
  await expect(button(page, "Receipts")).toHaveCount(0);
});

test("reorders tiles with a mouse, a finger, keys and buttons", async ({
  page,
}) => {
  await go(page, "settings-organize");
  await expect(button(page, "Save")).toBeDisabled();
  const start = await tiles(page, "visible");
  expect(start.slice(0, 4)).toEqual(["Food", "Transport", "Stay", "Fun"]);

  const centerOf = async (title: string) => {
    const { x, y, width, height } = await box(tile(page, title));
    return { x: x + width / 2, y: y + height / 2 };
  };
  const from = await centerOf("Food");
  const to = await centerOf("Stay");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await settle(page);
  expect((await tiles(page, "visible")).slice(0, 4)).toEqual([
    "Transport",
    "Stay",
    "Food",
    "Fun",
  ]);
  // The click after a drag does not select the tile.
  await expect(tile(page, "Food")).toHaveAttribute("aria-pressed", "false");

  // Escape puts it back.
  await page.mouse.move(to.x, to.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y, { steps: 6 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await settle(page);
  expect((await tiles(page, "visible"))[2]).toBe("Food");

  // A finger has to hold first. Playwright cannot drag by touch.
  const touch = (type: string, point: { x: number; y: number }) =>
    tile(page, "Food").dispatchEvent(type, {
      pointerId: 7,
      pointerType: "touch",
      button: 0,
      bubbles: true,
      clientX: point.x,
      clientY: point.y,
    });
  await touch("pointerdown", to);
  await page.waitForTimeout(250);
  await touch("pointermove", from);
  await touch("pointerup", from);
  await settle(page);
  expect((await tiles(page, "visible"))[0]).toBe("Food");

  await tile(page, "Food").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  expect((await tiles(page, "visible"))[5]).toBe("Food");
  await expect(tile(page, "Food")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Move earlier").click();
  await expect(
    page.getByRole("group", { name: "Move Food" }).getByText("5 of 10")
  ).toBeVisible();
});

test("hides, saves and resets tiles", async ({ page }) => {
  await go(page, "settings-categories");
  await button(page, "Reorder & hide tiles").click();
  await button(page, "Show Pets").click();
  // Hiding by keyboard keeps focus on the same tile's button.
  await button(page, "Hide Food").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Show Food")).toBeFocused();
  expect(await tiles(page, "hidden")).toEqual(["Food"]);

  await back(page);
  const discard = page.getByRole("alertdialog", { name: "Discard changes?" });
  await discard.getByRole("button", { name: "Cancel" }).click();
  await expect(discard).toBeHidden();
  await button(page, "Save").click();
  await expect(page.getByText("+ 2 more · 1 hidden")).toBeVisible();

  await button(page, "Reorder & hide tiles").click();
  await button(page, "Reset").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Reset" })
    .click();
  expect(await tiles(page, "hidden")).toEqual([]);
  await expect(button(page, "Save")).toBeDisabled();
  await expect(button(page, "Reset")).toHaveCount(0);
  await back(page);
  await expect(page.getByText("+ 3 more")).toBeVisible();
});

test("edits the reminder schedule", async ({ page }) => {
  await go(page, "settings-reminders");
  await button(page, /^Every Sunday, at 9pm/).click();
  const drawer = page.getByRole("dialog", { name: "Edit Reminder Schedule" });
  const save = drawer.getByRole("button", { name: "Save Changes" });
  await expect(save).toBeDisabled();
  await drawer.getByRole("combobox", { name: "Day of Week" }).click();
  await page.getByRole("option", { name: "Friday" }).click();
  await drawer.getByRole("combobox", { name: "TZ" }).click();
  await page.getByRole("option", { name: /Los Angeles/ }).click();
  await drawer.getByLabel("Time").fill("");
  await expect(drawer.getByText("Time is required")).toBeVisible();
  await expect(save).toBeDisabled();
  await drawer.getByLabel("Time").fill("08:30");
  await save.click();
  await expect(drawer).toBeHidden();
  await expect(button(page, /^Every Friday, at 8:30am/)).toContainText(
    "America/Los Angeles"
  );
  await page.getByRole("switch", { name: "Enabled" }).click();
  await expect(button(page, /^Every Friday/)).toHaveCount(0);
});

test("creates, renames and revokes a token", async ({ page }) => {
  await go(page, "settings-developer");
  await button(page, "Generate new token").click();
  await page.getByRole("textbox", { name: "Token name" }).fill("Laptop");
  await page.keyboard.press("Enter");
  const created = page.getByRole("dialog", { name: "New token" });
  await expect(created.getByText(/^example-token-\d{4}$/)).toBeVisible();
  await created.getByRole("button", { name: "Close" }).click();
  await expect(created).toBeHidden();

  await button(page, /^Laptop/).click();
  await page.getByRole("textbox", { name: "Token name" }).fill("Desk");
  await button(page, "Save").click();
  await button(page, /^Desk/).click();
  await button(page, "Revoke token").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Revoke" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, /^Desk/)).toHaveCount(0);
});

test("adds and removes a phone number, and picks a base currency", async ({
  page,
}) => {
  await go(page, "settings-account");
  await button(page, /^Phone/).click();
  await button(page, "Share").click();
  await expect(page.getByText("+00 0000 0000")).toBeVisible();
  await button(page, "Remove phone number").click();
  await expect(page.getByText("Phone number removed")).toBeVisible();
  await expect(button(page, /^Phone/)).toContainText("Add");

  await button(page, /^SGD/).click();
  const drawer = page.getByRole("dialog", { name: "Select currency" });
  await drawer.getByRole("button", { name: /^Euro/ }).click();
  await expect(drawer).toBeHidden();
  await expect(button(page, /^EUR/)).toContainText("Euro");
});
