import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { readFormDraft } from "@/utils/formDraft";
import { useFormDraftCache } from "./useFormDraftCache";

const createForm = () => {
  const listeners = new Set<() => void>();
  const store = {
    state: { values: { amount: "" } },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const change = (amount: string) => {
    store.state = { values: { amount } };
    listeners.forEach((listener) => listener());
  };
  return { store, change };
};

beforeEach(() => sessionStorage.clear());

it("saves changes until the form is done", () => {
  const form = createForm();
  const { result } = renderHook(() => useFormDraftCache("test", form));
  form.change("30");
  expect(readFormDraft("test")).toEqual({ amount: "30" });

  result.current();
  // A slow answer that arrives while the page goes away.
  form.change("31");
  expect(readFormDraft("test")).toBeNull();
});
