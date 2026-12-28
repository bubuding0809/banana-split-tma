import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";

/** Fails a test on any page error or console error. */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const open = async (
  page: Page,
  id: string,
  theme: "dark" | "light" = "dark",
  look: "ios" | "android" = "ios"
) => {
  await page.goto(`/gallery.html?theme=${theme}&platform=${look}#/${id}`);
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
};

export const box = async (locator: Locator) => {
  const result = await locator.boundingBox();
  if (!result) throw new Error("Element has no box");
  return result;
};

export const settle = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          ({ effect }) => effect?.getComputedTiming().iterations !== Infinity
        )
        .map((animation) => animation.finished.catch(() => undefined))
    )
  );

/** Samples an element's top edge and opacity on every frame while `act` runs. */
export const recordFrames = async (
  page: Page,
  selector: string,
  act: () => Promise<void>,
  ms = 900
) => {
  await page.evaluate(
    ([selector, ms]) => {
      const frames: { top: number; opacity: number }[] = [];
      (window as unknown as { frames: typeof frames }).frames = frames;
      const start = performance.now();
      let height = 0;
      const sample = (opacity: number) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return;
        // This read can come before resize observers have run for the frame,
        // which is a position nobody sees. The next one counts.
        const resized = element.offsetHeight !== height;
        height = element.offsetHeight;
        if (!resized)
          frames.push({
            top: element.getBoundingClientRect().top,
            opacity,
          });
      };
      const step = () => {
        // Read here, before the frame is drawn. Between frames, WebKit can
        // report the start of a transition that has just ended.
        const element = document.querySelector(selector);
        const opacity = element ? Number(getComputedStyle(element).opacity) : 0;
        setTimeout(() => sample(opacity));
        if (performance.now() - start < ms) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    [selector, ms] as const
  );
  await act();
  await page.waitForTimeout(ms + 50);
  return page.evaluate(
    () =>
      (window as unknown as { frames: { top: number; opacity: number }[] })
        .frames
  );
};
