import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a custom text size next to a text color", () => {
    expect(cn("text-body text-foreground")).toBe("text-body text-foreground");
    expect(cn("text-body", "text-primary")).toBe("text-body text-primary");
  });

  it("lets a later size or radius win", () => {
    expect(cn("text-body", "text-callout")).toBe("text-callout");
    expect(cn("text-body", "text-[20px]")).toBe("text-[20px]");
    expect(cn("rounded-card", "rounded-none")).toBe("rounded-none");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, undefined, null, "b")).toBe("a b");
  });
});
