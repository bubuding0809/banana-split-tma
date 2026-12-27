import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./HomePage";

describe("homepage", () => {
  it("links to the bot, the email and the public pages", () => {
    render(<HomePage />);
    const hrefs = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "https://t.me/BananaSplitzBot",
        "mailto:bananasplitzsg@gmail.com",
        "https://banana-split-tma-lambda.vercel.app/docs/claude",
        "https://banana-split-tma-lambda.vercel.app/support",
        "https://banana-split-tma-lambda.vercel.app/privacy",
      ])
    );
  });
});
