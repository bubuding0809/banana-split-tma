import { readdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { COMPONENTS } from "../src/docs/content";
import { expect, settle, test } from "./helpers";

const ids = COMPONENTS.map(({ id }) => id);

test("every component has a docs page and an example", () => {
  const names = (folder: string) =>
    readdirSync(folder)
      .map((file) => file.replace(".tsx", ""))
      .sort();
  expect([...ids].sort()).toEqual(names("../../packages/ui/src/components"));
  expect([...ids].sort()).toEqual(names("src/docs/examples"));
});

for (const theme of ["light", "dark"])
  test(`examples are accessible: ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const id of ids) {
      await page.goto(`/preview.html?theme=${theme}&page=${id}#/${id}`);
      await expect(page.locator("#root > *").first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        // The colors are Telegram's own.
        .disableRules(["color-contrast", "page-has-heading-one", "region"])
        .analyze();
      expect(violations.map((violation) => `${id}: ${violation.id}`)).toEqual(
        []
      );
    }
  });

test("a component page shows the example and its code", async ({ page }) => {
  await page.goto("/?theme=light#/components/drawer");
  await expect(page).toHaveTitle(/^Drawer/);
  const code = page.locator(".docs-code");
  await expect(code).toContainText("@banananasplitz/ui/components/drawer");
  await expect(code).not.toContainText("@repo/ui");
  const phone = page.frameLocator("iframe");
  await phone.getByRole("button", { name: "Show expense" }).click();
  await expect(
    phone.getByRole("dialog", { name: "Ramen dinner" })
  ).toBeVisible();
  // Changing the theme must not reload the example.
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(phone.locator("html")).toHaveClass(/dark/);
  await expect(phone.getByRole("dialog")).toBeVisible();
});

test("copies the code", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "WebKit has no clipboard permission");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#/install");
  await page.getByRole("button", { name: "Copy" }).first().click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "npm install @banananasplitz/ui"
  );
});

test("the menu on a phone goes to a page and closes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Cell" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cell");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const theme of ["light", "dark"])
  test(`docs pages fit and are accessible: ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    for (const path of [
      "",
      "install",
      "colors",
      "telegram",
      "telegram-ui",
      "components/cell",
    ]) {
      await page.goto(`/?theme=${theme}&page=${path}#/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await settle(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        )
      ).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page })
        .exclude("iframe")
        .disableRules(["color-contrast"])
        .analyze();
      expect(violations.map((violation) => `${path}: ${violation.id}`)).toEqual(
        []
      );
    }
  });
