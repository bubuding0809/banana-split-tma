import type { Page } from "@playwright/test";
import { box, expect, open, recordFrames, settle, test } from "./helpers";

const DRAWER = '[data-slot="drawer-content"]';
const OVERLAY = '[data-slot="drawer-overlay"]';

for (const name of ["Long drawer", "Mounted already open"]) {
  test(`drawer slides both ways: ${name}`, async ({ page }) => {
    await open(page, "drawer");
    const opening = await recordFrames(page, DRAWER, () =>
      page.getByRole("button", { name }).click()
    );
    const { height } = page.viewportSize()!;
    // A busy machine drops the first frames, so this is not the full height.
    expect(opening[0]!.top).toBeGreaterThan(height * 0.5);
    expect(new Set(opening.map(({ top }) => Math.round(top))).size)
      // An instant jump has one or two positions.
      .toBeGreaterThan(8);

    const closing = await recordFrames(page, OVERLAY, () =>
      page.getByRole("button", { name: "Close" }).click()
    );
    // The backdrop only ever gets lighter. A flash back is a visible flicker.
    for (let i = 1; i < closing.length; i++)
      expect(closing[i]!.opacity).toBeLessThanOrEqual(
        closing[i - 1]!.opacity + 0.001
      );
    await expect(page.locator(DRAWER)).toHaveCount(0);
  });
}

test("drawer follows a drag, snaps back, and dismisses", async ({ page }) => {
  await open(page, "drawer");
  const trigger = page.getByRole("button", { name: "Long drawer" });
  await trigger.click();
  await settle(page);
  const drawer = page.locator(DRAWER);
  const start = (await box(drawer)).y;
  const drag = async (distance: number, steps: number, pause: number) => {
    await page.mouse.move(201, start + 12);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(201, start + 12 + (distance * i) / steps);
      await page.waitForTimeout(pause);
    }
  };
  await drag(60, 10, 30);
  expect((await box(drawer)).y - start).toBeGreaterThan(30);
  await page.waitForTimeout(200);
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await box(drawer)).y))
    .toBe(Math.round(start));
  await drag(500, 14, 16);
  await page.mouse.up();
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("drawer closes with Escape and a tap outside", async ({ page }) => {
  await open(page, "drawer");
  const trigger = page.getByRole("button", { name: "Long drawer" });
  await trigger.click();
  await expect(
    page.getByRole("dialog", { name: "Transactions" })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(DRAWER)).toHaveCount(0);
  await trigger.click();
  await settle(page);
  await page.mouse.click(201, 20);
  await expect(page.locator(DRAWER)).toHaveCount(0);
});

test("long drawer scrolls to its last row", async ({ page }) => {
  await open(page, "drawer");
  await page.getByRole("button", { name: "Long drawer" }).click();
  await settle(page);
  expect((await box(page.locator(DRAWER))).height).toBeLessThanOrEqual(
    874 * 0.88 + 1
  );
  const last = page.getByText("Item 30", { exact: true });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
});

test("alert over a drawer dims it and leaves it open", async ({ page }) => {
  await open(page, "drawer");
  await page.getByRole("button", { name: /With a form/ }).click();
  await settle(page);
  await page.getByRole("button", { name: "Delete" }).click();
  const alert = page.getByRole("alertdialog");
  await expect(alert).toHaveAccessibleName("Delete this expense?");
  await settle(page);
  await expect(page.locator('[data-slot="alert-dialog-overlay"]')).toHaveCSS(
    "opacity",
    "0.5"
  );
  await alert.getByRole("button", { name: "Cancel" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Expense" })).toBeVisible();
});

test("alert needs an answer", async ({ page }) => {
  await open(page, "alert-dialog");
  const trigger = page.getByRole("button", { name: "Delete expense" });
  await trigger.click();
  const alert = page.getByRole("alertdialog");
  await settle(page);
  await page.mouse.click(10, 400);
  await expect(alert).toBeVisible();
  await alert.getByRole("button", { name: "Delete" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByText("Deleted 1 times")).toBeVisible();
  await expect(trigger).toBeFocused();
});

test("dropdown menu", async ({ page }) => {
  await open(page, "dropdown-menu");
  const trigger = page.getByRole("button", { name: "More" });
  await trigger.click();
  const menu = page.getByRole("menu");
  await settle(page);
  const { x, width } = await box(menu);
  expect(x).toBeGreaterThanOrEqual(16);
  expect(x + width).toBeLessThanOrEqual(402 - 16 + 0.5);
  await page.getByRole("menuitem", { name: "Currency" }).click();
  await expect(page.getByText("Picked: currency")).toBeVisible();
  await expect(menu).toHaveCount(0);
  await trigger.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Picked: delete")).toBeVisible();
});

test("a tall menu stays below the app's own header", async ({ page }) => {
  await open(page, "dropdown-menu");
  await page.setViewportSize({ width: 402, height: 330 });
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--inset-top", "96px")
  );
  await page.locator('[aria-haspopup="menu"]').first().click();
  await settle(page);
  const menu = await box(page.locator('[data-slot="dropdown-menu-content"]'));
  expect(menu.y).toBeGreaterThanOrEqual(96 + 8);
});

test("popover", async ({ page }) => {
  await open(page, "popover");
  await page.getByRole("button", { name: "More info" }).click();
  const popup = page.getByText("We convert everything");
  await expect(popup).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
});

test("snackbar", async ({ page }) => {
  await open(page, "snackbar");
  await page.getByRole("button", { name: "Plain" }).click();
  const snackbars = page.locator('[data-slot="snackbar"]:not([data-limited])');
  await expect(snackbars).toHaveText(/Link copied/);
  await expect(page.locator('[data-slot="snackbar-action"]')).toHaveCount(0);
  await page.getByRole("button", { name: "With an action" }).click();
  await expect(snackbars.first()).toContainText("Expense deleted");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Undone 1 times")).toBeVisible();
  await expect(page.getByText("Expense deleted")).toHaveCount(0);
});

test("snackbar leaves on its own", async ({ page }) => {
  await open(page, "snackbar");
  await page.getByRole("button", { name: "Plain" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  await page.mouse.move(200, 500);
  await expect(page.getByText("Link copied")).toHaveCount(0, {
    timeout: 8000,
  });
});

const inView = async (page: Page) => {
  const { y, height } = await box(
    page.locator('[data-slot="snackbar"]').first()
  );
  const viewport = page.viewportSize()!;
  expect(y).toBeGreaterThanOrEqual(8);
  expect(y + height).toBeLessThanOrEqual(viewport.height - 8);
  return { y, height };
};

test("snackbar moves to the top while a drawer is open", async ({ page }) => {
  await page.goto("/gallery.html?theme=dark#/blocks/pay");
  await page.getByRole("button", { name: "Save QR Code" }).click();
  await settle(page);
  const { y, height } = await inView(page);
  expect(y + height).toBeLessThan(120);
  const close = page.getByRole("button", { name: "Dismiss" });
  await expect(close).toBeVisible();
  await close.click();
  await expect(page.locator('[data-slot="snackbar"]')).toHaveCount(0);
});

test("snackbar sits at the bottom without a drawer", async ({ page }) => {
  await open(page, "snackbar");
  await page.getByRole("button", { name: "Plain" }).click();
  await settle(page);
  const { y } = await inView(page);
  expect(y).toBeGreaterThan(780);
});

test("snackbar clears a floating bar", async ({ page }) => {
  await page.goto("/gallery.html?theme=dark#/blocks/add-expense");
  await page
    .getByRole("textbox", { name: /amount/i })
    .first()
    .fill("30");
  await page
    .getByRole("textbox", { name: /description|details/i })
    .fill("Ramen");
  await page.getByRole("button", { name: /Next/ }).click();
  await page.getByRole("button", { name: /Next/ }).click();
  const bar = page.locator('[data-slot="floating-bar"]');
  await expect(bar).toBeVisible();
  const snackbar = page.locator('[data-slot="snackbar"]').first();
  await expect(snackbar).toBeVisible();
  await settle(page);
  const top = (await box(bar)).y;
  const { y, height } = await box(snackbar);
  expect(y + height).toBeLessThanOrEqual(top);
});

test("drawer glides when its content changes height", async ({ page }) => {
  await open(page, "drawer");
  await page.getByRole("button", { name: "Mounted already open" }).click();
  await expect
    .poll(() =>
      page.locator(DRAWER).evaluate((drawer) => {
        const { bottom } = drawer.getBoundingClientRect();
        return Math.round(bottom);
      })
    )
    .toBe(874);
  for (const name of ["Grow", "Shrink"]) {
    const frames = await recordFrames(page, DRAWER, () =>
      page.getByRole("button", { name }).click()
    );
    const tops = frames.map(({ top }) => top);
    expect(Math.abs(tops.at(-1)! - tops[0]!)).toBeCloseTo(240, -1);
    const steps = tops.slice(1).map((top, i) => Math.abs(top - tops[i]!));
    expect(Math.max(...steps)).toBeLessThan(90);
    expect(new Set(tops.map(Math.round)).size).toBeGreaterThan(8);
  }
});

test("nothing shows through under a shrinking drawer", async ({ page }) => {
  await open(page, "drawer", "light");
  await page.getByRole("button", { name: "Mounted already open" }).click();
  await page.getByRole("button", { name: "Grow" }).click();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    // Freeze the first moment of the shrink, when the gap is largest.
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      return animation;
    };
  });
  await page.getByRole("button", { name: "Shrink" }).click();
  await page.waitForTimeout(200);
  const shot = await page.screenshot({ scale: "css" });
  const colors = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    // Down the left edge, from inside the drawer to the bottom of the screen.
    return [
      ...new Set(
        Array.from({ length: 370 }, (_, y) =>
          context.getImageData(4, 500 + y, 1, 1).data.join()
        )
      ),
    ];
  }, shot.toString("base64"));
  expect(colors).toEqual(["239,239,244,255"]);
});
