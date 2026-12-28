import type { Locator, Page } from "@playwright/test";
import { box, expect, open as openPage, settle, test } from "./helpers";

/**
 * Numbers from Telegram for Android 13.4.6. If one of these fails, the
 * component drifted from the native look.
 */
const open = (page: Page, id: string, theme: "dark" | "light" = "light") =>
  openPage(page, id, theme, "android");

const lineOf = (row: Locator) =>
  row.evaluate((element) => {
    const { display, left, right } = getComputedStyle(element, "::before");
    return { display, left, right };
  });

test.describe("Android sizes", () => {
  test("cards, with the title inside", async ({ page }) => {
    await open(page, "radio-group");
    const section = page.locator('[data-slot="section"]').first();
    const title = section.locator('[data-slot="section-header"]');
    const content = section.locator('[data-slot="section-content"]');
    const [card, head] = [await box(content), await box(title)];
    expect([card.x, card.width]).toEqual([12, 402 - 24]);
    expect([head.x, head.width]).toEqual([card.x, card.width]);
    // They overlap by a pixel, so no seam shows.
    expect(card.y).toBe(head.y + head.height - 1);
    await expect(title).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(title).toHaveCSS("border-radius", "16px 16px 0px 0px");
    await expect(title).toHaveCSS("color", "rgb(41, 138, 207)");
    await expect(title).toHaveCSS("font-size", "14px");
    await expect(title).toHaveCSS("font-weight", "500");
    await expect(content).toHaveCSS("border-radius", "0px 0px 16px 16px");
  });

  test("gap between cards", async ({ page }) => {
    await open(page, "cell");
    const sections = page.locator('[data-slot="section"]');
    const [first, second] = [
      await box(sections.nth(0)),
      await box(sections.nth(1)),
    ];
    expect(second.y - (first.y + first.height)).toBe(12);
  });

  test("icon rows", async ({ page }) => {
    await open(page, "cell");
    const row = page
      .getByTestId("icon-rows")
      .locator('[data-slot="cell"]')
      .nth(1);
    const { x, y, width, height } = await box(row);
    expect(height).toBe(50);
    const icon = await box(row.locator('[data-slot="icon-tile"]'));
    expect([icon.x - x, icon.y - y, icon.width, icon.height]).toEqual([
      18, 11, 28, 28,
    ]);
    const title = row.locator('[data-slot="cell-title"]');
    expect((await box(title)).x - x).toBe(65);
    await expect(title).toHaveCSS("font-size", "16px");
    await expect(row.locator('[data-slot="cell-chevron"]')).toBeHidden();
    const value = row.locator('[data-slot="cell-action"]');
    await expect(value).toHaveCSS("color", "rgb(41, 138, 207)");
    const end = await box(value);
    expect(x + width - (end.x + end.width)).toBe(21);
    expect((await lineOf(row)).display).toBe("none");
  });

  test("rows with two lines and a switch", async ({ page }) => {
    await open(page, "blocks/group");
    const row = page
      .locator('[data-slot="cell"]')
      .filter({ hasText: "Simplify debts" });
    expect((await box(row)).height).toBe(60);
    const line = await lineOf(row);
    expect([line.display, line.left, line.right]).toEqual([
      "block",
      "65px",
      "0px",
    ]);
    const caption = row.locator('[data-slot="cell-caption"]');
    await expect(caption).toHaveCSS("font-size", "13px");
  });

  test("avatar rows", async ({ page }) => {
    await open(page, "cell");
    const rows = page.getByTestId("avatar-rows").locator('[data-slot="cell"]');
    const row = await box(rows.nth(1));
    const title = rows.nth(1).locator('[data-slot="cell-content"]');
    expect((await box(title)).x - row.x).toBe(72);
    expect((await lineOf(rows.nth(1))).left).toBe("72px");
  });

  test("switch", async ({ page }) => {
    await open(page, "switch");
    const toggle = page.getByRole("switch").first();
    const track = () =>
      toggle.evaluate((element) => {
        const { width, height, backgroundColor } = getComputedStyle(
          element,
          "::after"
        );
        return { width, height, backgroundColor };
      });
    const thumb = toggle.locator('[data-slot="switch-thumb"]');
    expect(await track()).toMatchObject({ width: "31px", height: "14px" });
    expect(await box(thumb)).toMatchObject({ width: 20, height: 20 });

    if ((await toggle.getAttribute("aria-checked")) === "true")
      await toggle.click();
    await settle(page);
    const off = await box(thumb);
    await toggle.click();
    await settle(page);
    expect((await box(thumb)).x - off.x).toBe(17);
    expect((await track()).backgroundColor).toBe("rgb(34, 154, 240)");
  });

  test("radio is a ring with a dot", async ({ page }) => {
    await open(page, "radio-group");
    const radio = page.getByRole("radio", { checked: true }).first();
    expect(await box(radio)).toMatchObject({ width: 20, height: 20 });
    await expect(radio).toHaveCSS("border-top-width", "2px");
    await settle(page);
    const dot = radio.locator('[data-slot="radio-group-indicator"]');
    expect(await box(dot)).toMatchObject({ width: 10, height: 10 });
    await expect(dot.locator("svg")).toBeHidden();
  });

  test("main button", async ({ page }) => {
    await open(page, "button");
    const button = page.getByRole("button", { name: "Default" });
    expect((await box(button)).height).toBe(48);
    await expect(button).toHaveCSS("font-size", "14px");
    await expect(button).toHaveCSS("border-radius", "24px");
  });

  test("drawer", async ({ page }) => {
    await open(page, "drawer");
    await page.getByRole("button", { name: "Long drawer" }).click();
    await settle(page);
    const drawer = page.locator('[data-slot="drawer-content"]');
    await expect(drawer).toHaveCSS("border-top-left-radius", "24px");
    await expect(drawer).toHaveCSS("transition-duration", "0.4s");
    const title = drawer.locator('[data-slot="drawer-title"]');
    await expect(title).toHaveCSS("font-size", "20px");
    const { x, width } = await box(drawer);
    expect((await box(title)).x - x).toBe(21);
    const close = await box(drawer.getByRole("button", { name: "Close" }));
    expect(close.x + close.width).toBe(x + width - 12);
  });

  test("drawer buttons line up with the cards", async ({ page }) => {
    await open(page, "drawer");
    await page.getByRole("button", { name: "With a form" }).click();
    await settle(page);
    const drawer = page.locator('[data-slot="drawer-content"]');
    const card = drawer.locator('[data-slot="section-content"]').first();
    const button = drawer.locator('[data-slot="drawer-footer"] button').first();
    expect((await box(button)).x).toBe((await box(card)).x);
  });

  test("a class from the caller still wins", async ({ page }) => {
    await open(page, "accordion");
    // `pl-[61px]` on the content of an accordion with an icon.
    await page.getByRole("button", { name: "Recurring rent" }).click();
    await expect(
      page.locator('[data-slot="accordion-content"] > .pl-\\[61px\\]').first()
    ).toHaveCSS("padding-left", "61px");

    // `size-5 rounded-full` on an icon tile.
    await open(page, "blocks/group");
    await page.getByRole("tab", { name: "Transactions" }).click();
    const tile = page.locator('[data-slot="icon-tile"].size-5').first();
    expect(await box(tile)).toMatchObject({ width: 20, height: 20 });
    const radius = await tile.evaluate((el) =>
      parseFloat(getComputedStyle(el).borderRadius)
    );
    expect(radius).toBeGreaterThan(20);
  });

  test("dialog", async ({ page }) => {
    await open(page, "alert-dialog");
    await page.getByRole("button", { name: "Delete expense" }).click();
    await settle(page);
    const dialog = page.getByRole("alertdialog");
    const { x, width } = await box(dialog);
    expect([x, width]).toEqual([24, 402 - 48]);
    await expect(dialog).toHaveCSS("border-radius", "12px");
    const title = dialog.locator('[data-slot="alert-dialog-title"]');
    await expect(title).toHaveCSS("font-size", "20px");
    expect((await box(title)).x - x).toBe(24);
    const action = dialog.locator('[data-slot="alert-dialog-action"]');
    const cancel = dialog.locator('[data-slot="alert-dialog-cancel"]');
    const [last, first] = [await box(action), await box(cancel)];
    expect(last.height).toBe(40);
    expect(last.x + last.width).toBe(x + width - 8);
    expect(last.x - (first.x + first.width)).toBe(8);
    await expect(action).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});

test.describe("ripple", () => {
  const row = (page: Page) =>
    page.getByTestId("icon-rows").locator('[data-slot="cell"]').nth(1);

  test("spreads from the finger and goes away", async ({ page }) => {
    await open(page, "cell");
    const target = row(page);
    await target.hover({ position: { x: 100, y: 20 } });
    await page.mouse.down();
    await expect(target).toHaveAttribute("data-ripple", "");
    const size = () =>
      target.evaluate((element) =>
        parseFloat(
          getComputedStyle(element, "::after").getPropertyValue("--ripple-size")
        )
      );
    // Reaches the corner that is furthest away.
    await expect.poll(size).toBeGreaterThan(270);
    expect(
      await target.evaluate((el) => el.style.getPropertyValue("--ripple-at"))
    ).toMatch(/^100(\.\d+)?px 20(\.\d+)?px$/);
    await page.mouse.up();
    await expect(target).not.toHaveAttribute("data-ripple", "");
  });

  test("shows for a quick tap, too", async ({ page }) => {
    await open(page, "cell");
    const target = row(page);
    // It is over in a quarter of a second, so look in the same turn.
    const shown = await target.evaluate((element) => {
      const options = { button: 0, bubbles: true };
      element.dispatchEvent(new PointerEvent("pointerdown", options));
      element.dispatchEvent(new PointerEvent("pointerup", options));
      return element.hasAttribute("data-ripple");
    });
    expect(shown).toBe(true);
    await expect(target).not.toHaveAttribute("data-ripple", "");
  });

  test("two fast taps both clean up", async ({ page }) => {
    await open(page, "cell");
    const target = row(page);
    for (let i = 0; i < 2; i++) {
      await target.dispatchEvent("pointerdown", { button: 0, bubbles: true });
      await target.dispatchEvent("pointerup", { button: 0, bubbles: true });
      await page.waitForTimeout(100);
    }
    await expect(target).not.toHaveAttribute("data-ripple", "");
    expect(await target.evaluate((el) => el.style.length)).toBe(0);
  });

  test("not when the finger scrolls", async ({ page }) => {
    await open(page, "cell");
    const target = row(page);
    await target.dispatchEvent("pointerdown", { button: 0, bubbles: true });
    await target.dispatchEvent("pointercancel", { bubbles: true });
    await page.waitForTimeout(150);
    await expect(target).not.toHaveAttribute("data-ripple", "");
  });

  test("not on something disabled", async ({ page }) => {
    await open(page, "cell");
    const target = page
      .getByTestId("icon-rows")
      .locator('[data-slot="cell"]:disabled')
      .first();
    await target.dispatchEvent("pointerdown", { button: 0, bubbles: true });
    await page.waitForTimeout(150);
    await expect(target).not.toHaveAttribute("data-ripple", "");
  });

  test("not on iOS", async ({ page }) => {
    await openPage(page, "cell");
    const target = row(page);
    await target.hover();
    await page.mouse.down();
    await page.waitForTimeout(150);
    await expect(target).not.toHaveAttribute("data-ripple", "");
    await page.mouse.up();
  });
});

test("the gallery switches looks", async ({ page }) => {
  await page.goto("/gallery.html");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Use Android look" }).click();
  await expect(html).toHaveAttribute("data-platform", "android");
  await page.getByRole("button", { name: "Use iOS look" }).click();
  await expect(html).not.toHaveAttribute("data-platform", "android");
});
