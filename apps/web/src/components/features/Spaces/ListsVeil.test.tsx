import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ME, setDeck } from "./deck";
import ListsVeil from "./ListsVeil";

const Lists = ({ space, loading }: { space: number; loading?: boolean }) => (
  <div>
    <ListsVeil space={space} />
    <div data-slot="tab-pane">
      <p>{loading ? <i data-slot="skeleton" /> : "Alex"}</p>
    </div>
  </div>
);
const veil = () =>
  document.querySelector<HTMLElement>("[data-slot=lists-veil]")!.style;
const at = (from: number, offset: number) =>
  act(() => setDeck({ from, offset, target: 0, speed: 0 }));

afterEach(cleanup);

it("goes soft with the card, and clears when it goes back", () => {
  render(<Lists space={ME} />);
  expect(veil().opacity).toBe("0");
  at(ME, 0.2);
  expect(Number(veil().opacity)).toBeCloseTo(0.27);
  at(ME, 1);
  expect(Number(veil().opacity)).toBeCloseTo(0.9);
  at(ME, 0);
  expect(veil().opacity).toBe("0");
  expect(veil().visibility).toBe("hidden");
});

it("stays soft until the lists of the next group are there", async () => {
  render(<Lists space={ME} />);
  cleanup();
  const page = render(<Lists key={-1} space={-1} loading />);
  expect(Number(veil().opacity)).toBe(0.55);
  page.rerender(<Lists key={-1} space={-1} />);
  await act(async () => {});
  expect(veil().opacity).toBe("0");
});
