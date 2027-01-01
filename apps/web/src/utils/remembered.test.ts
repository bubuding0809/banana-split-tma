import { QueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { rememberQueries } from "./remembered";

const ME = 1;
const keyOf = (path: string, input: object = {}) => [
  path.split("."),
  { input, type: "query" },
];
const CHAT = keyOf("chat.getChat", { chatId: -5 });
const USER = keyOf("user.getUser", { userId: ME });
const chat = {
  title: "Trip",
  createdAt: new Date("2026-12-01"),
  members: [{ id: 2, firstName: "Sam", phoneNumber: "+6581234567" }],
};
const me = {
  id: String(ME),
  botCanMessage: true,
  welcomedAt: new Date(),
  phoneNumber: "+6587654321",
  phoneNumberRequested: false,
};

let stops: (() => void)[] = [];
/** Opens the app, like a new visit does. */
const visit = ({ userId = ME, version = "a" } = {}) => {
  const client = new QueryClient();
  const stop = rememberQueries(client, { userId, version });
  stops.push(stop);
  return { client, leave: stop };
};
/** What the next visit starts with. */
const after = (answers: [readonly unknown[], unknown][]) => {
  const { client, leave } = visit();
  for (const [key, data] of answers) client.setQueryData(key, data);
  leave();
  return visit().client;
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  stops.forEach((stop) => stop());
  stops = [];
  vi.useRealTimers();
});

it("opens with the group and the user of the last visit", () => {
  const client = after([
    [CHAT, chat],
    [USER, me],
  ]);
  expect(client.getQueryData(CHAT)).toMatchObject({
    title: "Trip",
    createdAt: chat.createdAt,
  });
  expect(client.getQueryData(USER)).toEqual({
    ...me,
    phoneNumber: null,
    // So that nobody is asked for a number they have given.
    phoneNumberRequested: true,
  });
});

it("keeps the real age, so that it is asked for again", () => {
  vi.useFakeTimers({ now: 1_000_000 });
  const first = visit();
  first.client.setQueryData(CHAT, chat);
  first.leave();
  vi.setSystemTime(2_000_000);
  expect(visit().client.getQueryState(CHAT)?.dataUpdatedAt).toBe(1_000_000);
});

it("does not store phone numbers", () => {
  after([
    [CHAT, chat],
    [USER, me],
  ]);
  const stored = JSON.stringify({ ...localStorage });
  expect(stored).toContain("Sam");
  expect(stored).not.toMatch(/81234567|87654321/);
});

it.each(["chat.getMembers", "chat.getDebtorsMultiCurrency"])(
  "never starts with an old %s",
  (path) => {
    const key = keyOf(path, { chatId: -5 });
    expect(after([[key, [{ id: 2 }]]]).getQueryData(key)).toBeUndefined();
  }
);

it.each([
  ["somebody else", { ...me, id: "2" }],
  ["a new person", { ...me, welcomedAt: null }],
  ["somebody the bot cannot message", { ...me, botCanMessage: false }],
])("does not let in %s from memory", (_who, user) => {
  expect(after([[USER, user]]).getQueryData(USER)).toBeUndefined();
});

it("forgets everything for another account or another version", () => {
  after([[CHAT, chat]]);
  expect(visit({ userId: 2 }).client.getQueryData(CHAT)).toBeUndefined();
  expect(visit({ version: "b" }).client.getQueryData(CHAT)).toBeUndefined();
});

it("forgets a group that the user may not see anymore", async () => {
  const client = after([[CHAT, chat]]);
  const refusal = Object.assign(new TRPCClientError("no"), {
    data: { code: "FORBIDDEN" },
  });
  await client.prefetchQuery({
    queryKey: CHAT,
    queryFn: () => Promise.reject(refusal),
    retry: false,
  });
  stops.forEach((stop) => stop());
  expect(visit().client.getQueryData(CHAT)).toBeUndefined();
});

it("keeps other groups that were not opened this time", () => {
  const other = keyOf("chat.getChat", { chatId: -6 });
  after([[CHAT, chat]]);
  const client = after([[other, chat]]);
  expect(client.getQueryData(CHAT)).toBeDefined();
  expect(client.getQueryData(other)).toBeDefined();
});

it("starts empty when the storage is broken", () => {
  localStorage.setItem("tma:remembered", "{nope");
  expect(visit().client.getQueryCache().getAll()).toEqual([]);
});
