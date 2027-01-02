import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ME, setDeck } from "./deck";
import ListsMelt from "./ListsMelt";

const Lists = ({ space, name }: { space: number; name?: string }) => (
  <div>
    <ListsMelt space={space} />
    <div data-slot="tab-pane">
      <p>{name ?? <i data-slot="skeleton" />}</p>
    </div>
  </div>
);
const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot=${name}]`)!;
const at = (from: number, offset: number) =>
  act(() => setDeck({ from, offset, target: 0 }));

afterEach(cleanup);

it("dims with the card, and comes back when it does", () => {
  render(<Lists space={ME} name="Alex" />);
  expect(slot("lists-dim").style.opacity).toBe("");
  at(ME, 0.2);
  expect(Number(slot("lists-dim").style.opacity)).toBeCloseTo(0.15);
  // Never all of it: a blank sheet between two groups looks like a flash.
  at(ME, 1);
  expect(slot("lists-dim").style.opacity).toBe("0.5");
  at(ME, 0);
  expect(slot("lists-dim").style.opacity).toBe("");
});

it("keeps the old lists until the new ones are there", async () => {
  const page = render(<Lists key={1} space={-1} name="Alex" />);
  page.rerender(<Lists key={2} space={-2} />);
  expect(slot("lists-before").textContent).toBe("Alex");
  expect(slot("lists-before").style.opacity).toBe("");
  // On to the next one before that.
  page.rerender(<Lists key={3} space={-3} />);
  expect(slot("lists-before").textContent).toBe("Alex");
  page.rerender(<Lists key={3} space={-3} name="Sam" />);
  await act(async () => {});
  expect(slot("lists-before").style.opacity).toBe("0");
});

it("shows the lists at once when the same group comes back", () => {
  const page = render(<Lists key={1} space={-1} name="Alex" />);
  page.rerender(<p>Snapshots</p>);
  page.rerender(<Lists key={2} space={-1} name="Alex" />);
  expect(slot("lists-before").textContent).toBe("");
});

it("is not cut short by a card that stands still", () => {
  const page = render(<Lists key={1} space={-1} name="Alex" />);
  at(-1, 1);
  page.rerender(<Lists key={2} space={-2} name="Sam" />);
  const melting = slot("lists-dim").style.transition;
  expect(melting).toContain("opacity");
  // A new page puts its card in place, which is a scroll as well.
  at(-2, 0);
  expect(slot("lists-dim").style.transition).toBe(melting);
});
