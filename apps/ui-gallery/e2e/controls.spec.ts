import { readdirSync, readFileSync } from "node:fs";
import { box, expect, open, settle, test } from "./helpers";
import { PAGE_IDS } from "./pages";

test("the gallery lists every page", async ({ page }) => {
  await page.goto("/gallery.html");
  const links = page.locator('a[data-slot="cell"]:not([href^="#/blocks/"])');
  await expect(links).toHaveCount(PAGE_IDS.length);
  const ids = await links.evaluateAll((items) =>
    items.map((item) => item.getAttribute("href")?.slice(2))
  );
  expect(ids).toEqual(PAGE_IDS);
});

test("every component file is used in the gallery", () => {
  const files = readdirSync("../../packages/ui/src/components").map((file) =>
    file.replace(".tsx", "")
  );
  // Shown on a page with a different name, or on every page.
  const elsewhere = [
    "emoji-tile",
    "progress",
    "quote",
    "screen",
    "section",
    "separator",
    "skeleton",
    "spinner",
  ];
  expect(files.filter((file) => !elsewhere.includes(file)).sort()).toEqual(
    PAGE_IDS.filter((id) => !["loading", "virtual"].includes(id)).sort()
  );
});

test("button", async ({ page }) => {
  await open(page, "button");
  await page.getByRole("button", { name: "Default" }).click();
  await page.getByRole("button", { name: "Default" }).press("Enter");
  await expect(page.getByText("Tapped 2 times")).toBeVisible();
  await expect(page.getByRole("button", { name: /Disabled/ })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Link" })).toHaveAttribute(
    "href",
    "#/button"
  );
});

test("switch toggles from its row and the keyboard", async ({ page }) => {
  await open(page, "switch");
  const control = page.getByRole("switch", { name: /Simplify debts/ });
  await expect(control).not.toBeChecked();
  await page.getByText("Simplify debts").click();
  await expect(control).toBeChecked();
  await control.press("Space");
  await expect(control).not.toBeChecked();
  await control.click();
  await expect(control).toBeChecked();
  await expect(page.getByRole("switch", { name: "Disabled" })).toBeDisabled();
});

test("switch thumb travels to the far side", async ({ page }) => {
  await open(page, "switch");
  const control = page.getByRole("switch", { name: "Notify group" });
  const thumb = control.locator('[data-slot="switch-thumb"]');
  await settle(page);
  const [outer, inner] = [await box(control), await box(thumb)];
  expect(outer.x + outer.width - (inner.x + inner.width)).toBeCloseTo(2, 0);
});

test("checkbox toggles once per tap", async ({ page }) => {
  await open(page, "checkbox");
  await page.getByText("Sam Wilson").click();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("checkbox", { name: "Sam Wilson" }).click();
  await expect(page.getByText("1 selected")).toBeVisible();
  await page.getByRole("checkbox", { name: "Alex Carter" }).press("Space");
  await expect(page.getByText("0 selected")).toBeVisible();
});

test("radio group", async ({ page }) => {
  await open(page, "radio-group");
  await expect(page.getByRole("radiogroup")).toHaveAccessibleName("Split type");
  await page.getByText("By shares").click();
  await expect(page.getByRole("radio", { name: "By shares" })).toBeChecked();
  await page.getByRole("radio", { name: "By shares" }).press("ArrowUp");
  await expect(
    page.getByRole("radio", { name: "Exact amounts" })
  ).toBeChecked();
});

test("tabs", async ({ page }) => {
  await open(page, "tabs");
  await page.getByRole("tab", { name: "Transactions" }).click();
  await expect(page.getByText("Panel: transactions")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Panel: stats")).toBeVisible();
  await settle(page);
  const lens = await box(page.locator('[data-slot="tabs-indicator"]').first());
  const tab = await box(page.getByRole("tab", { name: "Stats" }));
  expect(Math.abs(lens.x - tab.x)).toBeLessThan(0.5);
});

test("chips", async ({ page }) => {
  await open(page, "chip-group");
  await page.getByRole("button", { name: /Stay/ }).click();
  await expect(page.getByText("2 on")).toBeVisible();
  await page.getByRole("button", { name: /Food/ }).click();
  await expect(page.getByText("1 on")).toBeVisible();
  await expect(page.getByRole("button", { name: /Stay/ })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("stepper stops at its limits", async ({ page }) => {
  await open(page, "stepper");
  const input = page.getByRole("textbox", { name: "Shares" });
  const more = page.getByRole("button", { name: "Increase" });
  await more.click();
  await more.click();
  await expect(input).toHaveValue("4");
  await expect(more).toBeDisabled();
  await input.fill("99");
  await input.blur();
  await expect(input).toHaveValue("4");
  await input.press("ArrowDown");
  await expect(input).toHaveValue("3");
});

test("slider", async ({ page }) => {
  await open(page, "slider");
  const slider = page.getByRole("slider", { name: "Your share" });
  await slider.press("ArrowRight");
  await expect(page.getByText("Your share: 61%")).toBeVisible();
  await slider.press("End");
  await expect(page.getByText("Your share: 100%")).toBeVisible();
  const control = await box(page.locator('[data-slot="slider-control"]'));
  const thumb = await box(page.locator('[data-slot="slider-thumb"]'));
  expect(thumb.x + thumb.width).toBeLessThanOrEqual(
    control.x + control.width + 0.5
  );
  const middle = control.y + control.height / 2;
  await page.mouse.move(thumb.x + thumb.width / 2, middle);
  await page.mouse.down();
  await page.mouse.move(control.x + control.width / 2, middle, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText(/Your share: (49|50|51)%/)).toBeVisible();
});

test("input", async ({ page }) => {
  await open(page, "input");
  await page.getByRole("textbox", { name: "Description" }).fill("Ramen");
  await expect(page.getByText("5/60 characters")).toBeVisible();
  await page.getByText("Phone", { exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Phone" })).toBeFocused();
  await expect(
    page.getByRole("textbox", { name: "Email" })
  ).toHaveAccessibleDescription("Enter a valid email address");
  // iOS zooms the page when a focused field is under 16px.
  const sizes = await page
    .locator("input, textarea")
    .evaluateAll((fields) =>
      fields.map((field) => parseFloat(getComputedStyle(field).fontSize))
    );
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});

test("amount input accepts only amounts", async ({ page }) => {
  await open(page, "amount-input");
  const dollars = page.getByRole("textbox", { name: "Amount in dollars" });
  await dollars.fill("");
  await dollars.pressSequentially("12.345abc");
  await expect(dollars).toHaveValue("12.34");
  const yen = page.getByRole("textbox", { name: "Amount in yen" });
  await yen.pressSequentially("52.0");
  await expect(yen).toHaveValue("520");
  await expect(yen).toHaveAttribute("inputmode", "numeric");
  await dollars.fill("1234567890.12");
  const clipped = await dollars.evaluate(
    (input) => input.scrollWidth > input.clientWidth + 1
  );
  expect(clipped).toBe(false);
});

test("select", async ({ page }) => {
  await open(page, "select");
  const trigger = page.getByRole("combobox", { name: /Currency/ });
  await expect(trigger).toContainText("Singapore Dollar");
  await trigger.click();
  await page.getByRole("option", { name: "Japanese Yen" }).click();
  await expect(trigger).toContainText("Japanese Yen");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await trigger.press("Enter");
  // Keys pressed before focus moves into the menu are lost.
  await expect(
    page.getByRole("option", { name: "Japanese Yen" })
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "US Dollar" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(trigger).toContainText("US Dollar");
  const separator = await page
    .locator('[data-slot="cell"]')
    .nth(1)
    .evaluate((row) => getComputedStyle(row, "::before").content);
  expect(separator).not.toBe("none");
});

test("accordion", async ({ page }) => {
  await open(page, "accordion");
  const trigger = page.getByRole("button", { name: "Recurring rent" });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(page.getByText("Every month on the 1st")).toBeVisible();
  await trigger.press("Enter");
  await expect(page.getByText("Every month on the 1st")).toBeHidden();
  const second = page.getByRole("button", { name: "Folders" });
  expect(
    await second.evaluate((row) => getComputedStyle(row, "::before").content)
  ).not.toBe("none");
});

test("swipe actions", async ({ page }) => {
  await open(page, "swipe-actions");
  const row = page.locator('[data-slot="swipe-actions"]').first();
  const edit = row.getByRole("button", { name: "Edit" });
  await expect(edit).not.toBeInViewport();
  await row.evaluate((element) => element.scrollTo({ left: 999 }));
  await expect(edit).toBeInViewport();
  await edit.click();
  await expect(page.getByText("Edited 1 times")).toBeVisible();
  await expect
    .poll(() => row.evaluate((element) => element.scrollLeft))
    .toBe(0);
  await row.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Alex Carter")).toHaveCount(0);
});

test("avatar falls back when the photo fails", async ({ page }) => {
  await open(page, "avatar");
  await expect(page.getByRole("img", { name: "A sample photo" })).toBeVisible();
  await expect(page.getByTestId("broken")).toHaveText("A");
});

test("steps and banner", async ({ page }) => {
  await open(page, "steps");
  await expect(page.locator('[aria-current="step"]')).toHaveText("2Paid by");
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.locator('[aria-current="step"]')).toHaveText("3Split mode");
  await open(page, "banner");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Reminders are off")).toHaveCount(0);
});

test("reduced motion removes transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "switch");
  const duration = await page
    .locator('[data-slot="switch-thumb"]')
    .first()
    .evaluate((thumb) =>
      Math.max(
        ...getComputedStyle(thumb)
          .transitionDuration.split(",")
          .map((value) => parseFloat(value))
      )
    );
  expect(duration).toBeLessThan(0.001);
});

test("virtualized rows keep their separators and height", async ({ page }) => {
  await open(page, "virtual");
  const rows = page.locator('[data-slot="cell"]');
  const contents = await rows.evaluateAll((cells) =>
    cells.map((cell) => getComputedStyle(cell, "::before").content)
  );
  expect(contents).toEqual(["none", '""', '""', '""']);
  for (const row of await rows.all()) expect((await box(row)).height).toBe(78);
});

test("tiles", async ({ page }) => {
  await open(page, "tile");
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(page.getByText("Picked: Stay")).toBeVisible();
  const { width, height } = await box(
    page.getByRole("button", { name: "Stay" })
  );
  expect(width).toBeCloseTo(height, 0);
  await expect(page.locator('[data-slot="tile"][data-selected]')).toHaveCount(
    1
  );
});

test("option cards", async ({ page }) => {
  await open(page, "option-card");
  const group = page.getByRole("radiogroup", { name: "Split by" });
  await group.getByRole("radio", { name: /Exact/ }).click();
  await expect(group.getByRole("radio", { name: /Exact/ })).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(group.getByRole("radio", { name: /Shares/ })).toBeChecked();
  const widths = await Promise.all(
    (await group.getByRole("radio").all()).map(async (card) =>
      Math.round((await box(card)).width)
    )
  );
  expect(new Set(widths).size).toBe(1);
});

test("date input covers its row", async ({ page }) => {
  await open(page, "date-input");
  const input = page.getByLabel("Date", { exact: true });
  const row = page.locator('[data-slot="cell"]').first();
  expect(await box(input)).toEqual(await box(row));
  await input.fill("2027-01-02");
  await expect(row).toContainText("2 Jan 2027");
  await page.getByLabel("Time", { exact: true }).fill("08:30");
  await expect(page.locator('[data-slot="cell"]').nth(1)).toContainText(
    "08:30"
  );
});

test("split bar", async ({ page }) => {
  await open(page, "split-bar");
  const bars = page.getByRole("img");
  const widths = async (index: number) =>
    Promise.all(
      (await bars.nth(index).locator("span").all()).map(
        async (segment) => (await box(segment)).width
      )
    );
  const [owe = 0, owed = 0] = await widths(0);
  expect(owe / owed).toBeCloseTo(63.2 / 94, 1);
  const [tiny = 0, rest = 0] = await widths(1);
  expect(tiny).toBeGreaterThanOrEqual(6);
  expect(tiny + rest + 3).toBeCloseTo((await box(bars.nth(1))).width, 0);
  expect(await widths(2)).toHaveLength(1);
});

test("bar chart", async ({ page }) => {
  await open(page, "bar-chart");
  const chart = page.getByRole("group", { name: "Spending by category" });
  await settle(page);
  const marks = chart.locator('[data-slot="bar-chart-mark"]');
  const [stay, fun, , home] = await Promise.all(
    (await marks.all()).map(async (mark) => (await box(mark)).width)
  );
  expect(fun! / stay!).toBeCloseTo(111 / 184, 2);
  expect(home! / stay!).toBeCloseTo(0.02, 2);
  await chart.getByRole("button", { name: "🎟️ Fun, $111.00" }).click();
  await expect(page.getByText("3 expenses, 29% of total")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("3 expenses, 29% of total")).toHaveCount(0);
  await page.getByRole("tab", { name: "Date" }).click();
  await expect(
    page.getByRole("group", { name: "Spending by date" }).getByRole("button")
  ).toHaveCount(12);
});

test("floating bar stays in view", async ({ page }) => {
  await open(page, "floating-bar");
  const bar = page.locator('[data-slot="floating-bar"]');
  await bar.click();
  await expect(page.getByText("Opened")).toBeVisible();
  const { y, height } = await box(bar);
  expect(y + height).toBeLessThanOrEqual(874 - 16);
});

/**
 * Tailwind only generates classes it finds in scanned files. A library file it
 * misses fails silently, with unstyled elements.
 */
test("every class in the library has CSS", async ({ page }) => {
  const root = "../../packages/ui/src";
  const source = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
    .map((file) => readFileSync(`${root}/${file}`, "utf8"))
    .join("\n");
  // Words in string literals that look like utilities with a value.
  const classes = new Set(
    [...source.matchAll(/"([^"\n]+)"/g)]
      .flatMap(([, text = ""]) => text.split(/\s+/))
      .filter((word) =>
        /^(?:[a-z-]+:)*-?(?:bg|text|px|py|pt|pb|pl|pr|p|m|mx|my|mt|mb|ml|mr|gap|size|h|w|min-h|min-w|max-w|rounded|ring|grid|flex|top|left|z)-[\w./[\]()%-]+$/.test(
          word
        )
      )
  );
  expect(classes.size).toBeGreaterThan(150);
  await page.goto("/gallery.html");
  const missing = await page.evaluate(
    (names) => {
      const css = [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .map((rule) => rule.cssText)
        .join("\n");
      return names.filter((name) => !css.includes(`.${CSS.escape(name)}`));
    },
    [...classes]
  );
  expect(missing).toEqual([]);
});

test("menu items are padded", async ({ page }) => {
  await open(page, "dropdown-menu");
  await page.getByRole("button", { name: "More" }).click();
  const item = page.getByRole("menuitem", { name: "Currency" });
  await expect(item).toHaveCSS("padding-left", "20px");
  await expect(item).toHaveCSS("column-gap", "14px");
});

test("indeterminate checkbox is visible", async ({ page }) => {
  await page.goto("/gallery.html?theme=light#/blocks/edit-snapshot");
  const all = page.getByRole("checkbox", { name: "Select all expenses" });
  await expect(all).toHaveAttribute("aria-checked", "mixed");
  await expect(all).toHaveCSS("background-color", "rgb(0, 136, 255)");
});

test("bar chart draws nothing for zero", async ({ page }) => {
  await open(page, "bar-chart");
  await page.getByRole("tab", { name: "Date" }).click();
  await settle(page);
  const zero = page.getByRole("button", { name: /8 Dec, \$0\.00/ });
  expect(
    await zero
      .locator('[data-slot="bar-chart-mark"]')
      .evaluate((mark) => mark.getBoundingClientRect().height)
  ).toBe(0);
});

test("a long select value truncates and keeps its label", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/gallery.html?theme=dark#/blocks/edit-reminder");
  const row = page.getByRole("combobox", { name: /TZ|zone/i });
  await row.click();
  await page.getByRole("option", { name: /Buenos/ }).click();
  await settle(page);
  const label = await box(row.locator('[data-slot="cell-title"]'));
  expect(label.width).toBeGreaterThan(15);
  const { x, width } = await box(row);
  const value = await box(row.locator('[data-slot="select-value"]'));
  expect(value.x + value.width).toBeLessThanOrEqual(x + width - 15);
});

test("a loading button keeps its name and blocks taps", async ({ page }) => {
  await open(page, "button");
  const button = page.getByRole("button", { name: "Saving", exact: true });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute("aria-busy", "true");
});

test("selectable rows", async ({ page }) => {
  await open(page, "cell");
  const rows = page.getByTestId("pick-rows").locator('[data-slot="cell"]');
  await expect(rows.nth(1)).toHaveAttribute("data-selected", "");
  const row = await box(rows.nth(1));
  const media = await box(rows.nth(1).locator('[data-slot="emoji-tile"]'));
  const text = await box(rows.nth(1).locator('[data-slot="cell-title"]'));
  expect(media.x - row.x).toBe(52);
  const line = await rows
    .nth(1)
    .evaluate((cell) => parseFloat(getComputedStyle(cell, "::before").left));
  expect(Math.abs(text.x - row.x - line)).toBeLessThan(10);
});

test("action bar", async ({ page }) => {
  await open(page, "action-bar");
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByText("edit", { exact: true })).toBeVisible();
  const line = await box(page.getByRole("separator"));
  expect(line.width).toBe(1);
  expect(line.height).toBeGreaterThan(20);
});

test("row amount input shows its error state", async ({ page }) => {
  await open(page, "amount-input");
  const input = page.getByRole("textbox", { name: "Amount for Alex Carter" });
  await expect(page.getByRole("alert")).toHaveText("Enter an amount");
  const placeholder = await input.evaluate(
    (field) => getComputedStyle(field, "::placeholder").color
  );
  await input.pressSequentially("12.50x");
  await expect(input).toHaveValue("12.50");
  await expect(page.getByRole("alert")).toHaveCount(0);
  const normal = await input.evaluate(
    (field) => getComputedStyle(field, "::placeholder").color
  );
  expect(placeholder).not.toBe(normal);
});

test("the largest amount fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page, "amount-input");
  const input = page.getByRole("textbox", { name: "Amount in dollars" });
  await input.fill("9999999999.99");
  expect(
    await input.evaluate((field) => field.scrollWidth - field.clientWidth)
  ).toBeLessThanOrEqual(1);
});

test("emoji grid", async ({ page }) => {
  await open(page, "emoji-grid");
  await page.getByRole("button", { name: "pizza" }).click();
  await expect(page.getByText("Picked: 🍕")).toBeVisible();
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(1);
});

test("the caret starts before an empty amount", async ({ page }) => {
  await open(page, "amount-input");
  const input = page.getByRole("textbox", { name: "Amount in dollars" });
  await expect(input).toHaveCSS("text-align", "center");
  await input.fill("");
  await expect(input).toHaveCSS("text-align", "left");
});

test("a short vertical separator is centered", async ({ page }) => {
  await page.goto("/gallery.html?theme=dark#/blocks/group");
  await page.getByRole("tab", { name: "Transactions" }).click();
  const bar = page.locator('[data-slot="floating-bar"]');
  const middle = (part: { y: number; height: number }) =>
    part.y + part.height / 2;
  // The bar slides in, so the two boxes only agree once it has stopped.
  await expect(async () => {
    const outer = await box(bar);
    const line = await box(bar.locator('[data-slot="separator"]').first());
    expect(Math.abs(middle(line) - middle(outer))).toBeLessThan(2);
  }).toPass({ timeout: 5000 });
});
