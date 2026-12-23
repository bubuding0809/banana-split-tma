import AxeBuilder from "@axe-core/playwright";
import { PAGE_IDS } from "./pages";
import { expect, open, settle, test } from "./helpers";

for (const theme of ["dark", "light"] as const) {
  for (const id of PAGE_IDS) {
    test(`${id} has no accessibility violations in ${theme}`, async ({
      page,
    }) => {
      await open(page, id, theme);
      await settle(page);
      const { violations } = await new AxeBuilder({ page })
        // Base UI internals, hidden from assistive tech while a popup is open.
        .exclude("[data-base-ui-focus-guard]")
        // Not covered here. The colors are copied from Telegram, and some of
        // them are under 4.5:1.
        .disableRules(["color-contrast"])
        .analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])
      ).toEqual([]);
    });

    test(`${id} fits narrow phones in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, id, theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    });
  }
}

test("open popups have no accessibility violations", async ({ page }) => {
  const scan = async () => {
    await settle(page);
    const { violations } = await new AxeBuilder({ page })
      // Base UI internals, hidden from assistive tech while a popup is open.
      .exclude("[data-base-ui-focus-guard]")
      // Menus portal outside the page landmarks, as they should.
      .disableRules(["color-contrast", "region"])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])
    ).toEqual([]);
  };
  await open(page, "drawer");
  await page.getByRole("button", { name: "Long drawer" }).click();
  await scan();
  await open(page, "alert-dialog");
  await page.getByRole("button", { name: "Delete expense" }).click();
  await scan();
  await open(page, "dropdown-menu");
  await page.getByRole("button", { name: "More" }).click();
  await scan();
  await open(page, "select");
  await page.getByRole("combobox", { name: /Currency/ }).click();
  await scan();
  await open(page, "snackbar");
  await page.getByRole("button", { name: "With an action" }).click();
  await scan();
});

test("touch targets are at least 44px tall", async ({ page }) => {
  const misses: string[] = [];
  for (const id of PAGE_IDS) {
    await open(page, id);
    misses.push(
      ...(await page.evaluate((id) => {
        const selector =
          'button, a[href], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"]';
        return [...document.querySelectorAll<HTMLElement>(selector)].flatMap(
          (element) => {
            // Inside a label, the whole row is the target.
            if (element.closest("label")) return [];
            const { height } = element.getBoundingClientRect();
            const before = getComputedStyle(element, "::before");
            const extra =
              before.content !== "none" && before.position === "absolute"
                ? -(parseFloat(before.top) + parseFloat(before.bottom))
                : 0;
            return height + Math.max(0, extra) >= 44
              ? []
              : [
                  `${id}: ${element.textContent || element.ariaLabel} ${height}`,
                ];
          }
        );
      }, id))
    );
  }
  expect(misses).toEqual([]);
});
