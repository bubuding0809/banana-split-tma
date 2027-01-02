import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { openFrom, setDeck } from "./deck";
import SpaceLights from "./SpaceLights";

const names = ["Alex", "Sam", "Kim"];
const Lights = ({ here }: { here: number }) => (
  <SpaceLights
    space={-here - 1}
    around={names.map((name, at) => ({
      slot: at - here,
      one: { chatId: -at - 1, name },
    }))}
    className=""
  />
);
const levels = () =>
  [...document.querySelectorAll<HTMLElement>("[data-light]")].map((light) =>
    Number(light.style.opacity)
  );
const isFading = () => !!document.querySelector("[class~=opacity-0]");

afterEach(cleanup);

it("mixes the lights of a swipe, and goes on with them on the next page", () => {
  setDeck({ from: -1, offset: 0, target: 0 });
  const page = render(<Lights here={0} />);
  expect(levels()).toEqual([1, 0, 0]);
  setDeck({ from: -1, offset: 0.25, target: 0 });
  expect(levels()).toEqual([0.75, 0.25, 0]);

  setDeck({ from: -1, offset: 1, target: 1 });
  expect(levels()).toEqual([0, 1, 0]);
  openFrom(-1, -2, 1);
  page.rerender(<Lights here={1} />);
  expect(levels()).toEqual([0, 1, 0]);
  expect(isFading()).toBe(false);
});

it("keeps the last light for a while after a tap", () => {
  setDeck({ from: -1, offset: 0, target: 0 });
  const page = render(<Lights here={0} />);
  page.rerender(<Lights here={2} />);
  expect(levels()).toEqual([0, 0, 1]);
  expect(isFading()).toBe(true);
});
