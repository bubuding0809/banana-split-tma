import { box, expect, open, settle, test } from "./helpers";

/**
 * Numbers measured from native Telegram for iOS at 402 x 874. If one of these
 * fails, the component drifted from the native look.
 */
test.describe("native metrics", () => {
  test("cards", async ({ page }) => {
    await open(page, "cell");
    const cards = page.locator('[data-slot="section-content"]');
    const card = await box(cards.nth(1));
    expect(card.x).toBe(16);
    expect(card.width).toBe(370);
    await expect(cards.nth(1)).toHaveCSS("border-radius", "26px");
    await expect(cards.nth(1)).toHaveCSS("background-color", "rgb(28, 28, 29)");

    const sections = page.locator('[data-slot="section"]');
    const first = await box(sections.nth(0));
    const second = await box(sections.nth(1));
    expect(second.y - (first.y + first.height)).toBe(24);
  });

  test("icon rows", async ({ page }) => {
    await open(page, "cell");
    const rows = page.getByTestId("icon-rows").locator('[data-slot="cell"]');
    for (const row of await rows.all())
      expect((await box(row)).height).toBe(52);

    const row = rows.nth(1);
    const { x, width, y } = await box(row);
    const icon = await box(row.locator('[data-slot="icon-tile"]'));
    expect([icon.x - x, icon.y - y, icon.width, icon.height]).toEqual([
      16, 11, 30, 30,
    ]);
    const title = row.locator('[data-slot="cell-title"]');
    expect((await box(title)).x - x).toBe(61);
    await expect(title).toHaveCSS("font-size", "17px");
    await expect(title).toHaveCSS("line-height", "22px");
    const chevron = await box(row.locator('[data-slot="cell-chevron"]'));
    expect([chevron.width, chevron.height]).toEqual([7, 12]);
    expect(x + width - (chevron.x + chevron.width)).toBe(15);
  });

  test("separators", async ({ page }) => {
    await open(page, "cell");
    const line = (testId: string, index: number) =>
      page
        .getByTestId(testId)
        .locator('[data-slot="cell"]')
        .nth(index)
        .evaluate((element) => {
          const style = getComputedStyle(element, "::before");
          return {
            content: style.content,
            left: style.left,
            right: style.right,
            transform: style.transform,
          };
        });
    expect((await line("icon-rows", 0)).content).toBe("none");
    const icon = await line("icon-rows", 1);
    expect([icon.left, icon.right]).toEqual(["60px", "16px"]);
    expect(icon.transform).toMatch(/^matrix\(1, 0, 0, 0\.333/);
    const avatar = await line("avatar-rows", 1);
    expect([avatar.left, avatar.right]).toEqual(["60px", "0px"]);
    const label = await line("label-rows", 1);
    expect([label.left, label.right]).toEqual(["16px", "16px"]);
  });

  test("avatar and label rows", async ({ page }) => {
    await open(page, "cell");
    const row = page
      .getByTestId("avatar-rows")
      .locator('[data-slot="cell"]')
      .first();
    const { x, height } = await box(row);
    expect(height).toBe(78);
    const avatar = await box(row.locator('[data-slot="avatar"]'));
    expect([avatar.x - x, avatar.width, avatar.height]).toEqual([11, 40, 40]);
    const label = page
      .getByTestId("label-rows")
      .locator('[data-slot="cell"]')
      .first();
    expect((await box(label)).height).toBe(69);
  });

  test("controls", async ({ page }) => {
    await open(page, "tabs");
    const list = page.getByRole("tablist", { name: "Group" });
    expect((await box(list)).height).toBe(40);
    await settle(page);
    const indicator = list.locator('[data-slot="tabs-indicator"]');
    const active = page.getByRole("tab", { name: "Balances" });
    const [lens, tab] = [await box(indicator), await box(active)];
    expect(lens.height).toBe(34);
    expect(Math.abs(lens.x - tab.x)).toBeLessThan(0.5);
    expect(Math.abs(lens.width - tab.width)).toBeLessThan(0.5);

    await open(page, "button");
    const button = page.getByRole("button", { name: "Default" });
    expect((await box(button)).height).toBe(52);
    const glass = await box(page.getByRole("button", { name: "Share" }));
    expect([glass.width, glass.height]).toEqual([44, 44]);
  });

  test("light colors", async ({ page }) => {
    await open(page, "cell", "light");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(239, 239, 244)"
    );
    await expect(
      page.locator('[data-slot="section-content"]').first()
    ).toHaveCSS("background-color", "rgb(255, 255, 255)");
  });

  test("pressing a control grows its longer side by 20px", async ({ page }) => {
    await open(page, "button");
    for (const name of ["Default", "Share"]) {
      const button = page.getByRole("button", { name });
      const before = await box(button);
      await button.hover();
      await page.mouse.down();
      await settle(page);
      const pressed = await box(button);
      await page.mouse.up();
      expect(pressed.width - before.width).toBeCloseTo(20, 0);
      // Even scaling keeps the shape.
      expect(pressed.width / pressed.height).toBeCloseTo(
        before.width / before.height,
        1
      );
    }
  });
});
