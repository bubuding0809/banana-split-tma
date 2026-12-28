import AxeBuilder from "@axe-core/playwright";
import { PAGE_IDS } from "./pages";
import { expect, open, settle, test } from "./helpers";

const LOOKS = ["ios", "android"] as const;

for (const [theme, look] of (["dark", "light"] as const).flatMap((theme) =>
  LOOKS.map((look) => [theme, look] as const)
)) {
  for (const id of PAGE_IDS) {
    test(`${id} has no accessibility violations in ${theme} ${look}`, async ({
      page,
    }) => {
      await open(page, id, theme, look);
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

    test(`${id} fits narrow phones in ${theme} ${look}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, id, theme, look);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    });
  }
}

for (const look of LOOKS)
  test(`open popups have no accessibility violations: ${look}`, async ({
    page,
  }) => {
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
    await open(page, "drawer", "dark", look);
    await page.getByRole("button", { name: "Long drawer" }).click();
    await scan();
    await open(page, "alert-dialog", "dark", look);
    await page.getByRole("button", { name: "Delete expense" }).click();
    await scan();
    await open(page, "dropdown-menu", "dark", look);
    await page.getByRole("button", { name: "More" }).click();
    await scan();
    await open(page, "select", "dark", look);
    await page.getByRole("combobox", { name: /Currency/ }).click();
    await scan();
    await open(page, "snackbar", "dark", look);
    await page.getByRole("button", { name: "With an action" }).click();
    await scan();
  });

for (const look of LOOKS)
  test(`touch targets are at least 44px tall: ${look}`, async ({ page }) => {
    const misses: string[] = [];
    for (const id of PAGE_IDS) {
      await open(page, id, "dark", look);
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
                before.content !== "none" &&
                before.display !== "none" &&
                before.position === "absolute"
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
