import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseOptions } from "./args.js";
import { categoryCommands } from "./commands/category.js";
import { chatCommands } from "./commands/chat.js";
import { currencyCommands } from "./commands/currency.js";
import { expenseCommands } from "./commands/expense.js";
import { meCommands } from "./commands/me.js";
import { recurringCommands } from "./commands/recurring.js";
import { reminderCommands } from "./commands/reminder.js";
import { settlementCommands } from "./commands/settlement.js";
import { snapshotCommands } from "./commands/snapshot.js";
import { transferCommands } from "./commands/transfer.js";

const COMMANDS = [
  ...categoryCommands,
  ...chatCommands,
  ...currencyCommands,
  ...expenseCommands,
  ...meCommands,
  ...recurringCommands,
  ...reminderCommands,
  ...settlementCommands,
  ...snapshotCommands,
  ...transferCommands,
];

const GLOBALS = {
  "api-key": { type: "string" as const, description: "" },
  "api-url": { type: "string" as const, description: "" },
};

/** Splits a line of shell the way the shell does, for simple quoting. */
function words(line: string): string[] {
  return [...line.matchAll(/(?:'[^']*'|"[^"]*"|[^\s'"])+/g)].map(([word]) =>
    word.replace(/'([^']*)'|"([^"]*)"/g, (_all, a, b) => a ?? b)
  );
}

/** Every `banana …` line in the code blocks of a Markdown file. */
function examplesIn(file: string): string[] {
  const text = readFileSync(new URL(file, import.meta.url), "utf8");
  return [...text.matchAll(/```bash\n([\s\S]*?)```/g)]
    .flatMap(([, block]) => block!.replace(/\\\n/g, " ").split("\n"))
    .map((line) => line.replace(/^\w+=\$\((.*)\)$/, "$1").trim())
    .filter((line) => line.startsWith("banana "))
    .map((line) => line.replace(/\s+#.*$/, "").replace(/<[^>]*>/g, "123"));
}

const examples = [
  ...COMMANDS.flatMap((c) => c.examples ?? []),
  ...examplesIn("../skills/banana-cli/SKILL.md"),
  ...examplesIn("../README.md"),
];

describe("examples in the help, the skill and the README", () => {
  it.each([...new Set(examples)])("%s", (example) => {
    const [, name, ...args] = words(example);
    if (["help", "login", "install-skill"].includes(name!)) return;
    const command = COMMANDS.find((c) => c.name === name);
    expect(command, `unknown command ${name}`).toBeDefined();
    parseOptions(args, { ...command!.options, ...GLOBALS });
  });

  it("finds the examples", () => {
    expect(examplesIn("../skills/banana-cli/SKILL.md").length).toBeGreaterThan(
      20
    );
    expect(examplesIn("../README.md").length).toBeGreaterThan(15);
  });

  it("the skill's table names only real commands and options", () => {
    const skill = readFileSync(
      new URL("../skills/banana-cli/SKILL.md", import.meta.url),
      "utf8"
    );
    const rows = [...skill.matchAll(/^\| `([\w -]+)` *\| ([^|]*)\|/gm)];
    const setup = ["help", "login"];
    expect(rows.map(([, name]) => name).sort()).toEqual(
      [...setup, ...COMMANDS.map((c) => c.name)].sort()
    );
    for (const [, name, flags] of rows) {
      const command = COMMANDS.find((c) => c.name === name);
      if (!command) continue;
      const known = Object.keys(command.options);
      for (const [, flag] of flags!.matchAll(/`--([\w-]+)`/g)) {
        expect(known, `${name} --${flag}`).toContain(flag);
      }
    }
  });
});

describe("every command refuses input it does not know", () => {
  it.each(COMMANDS.map((c) => [c.name, c] as const))("%s", (_name, command) => {
    const parse =
      (...args: string[]) =>
      () =>
        parseOptions(args, command.options);
    expect(parse("--no-such-thing", "1")).toThrow(
      "Unknown option --no-such-thing"
    );
    expect(parse("stray")).toThrow('Unexpected "stray"');
    for (const [option, { type }] of Object.entries(command.options)) {
      if (type === "boolean") continue;
      expect(parse(`--${option}`)).toThrow(`--${option} needs a value`);
      expect(parse(`--${option}`, "--chat-id")).toThrow("needs a value");
      expect(parse(`--${option}=`)).toThrow(`--${option} is empty`);
    }
  });

  it("every ID, amount and currency has a format", () => {
    for (const { name, options } of COMMANDS) {
      for (const [option, { type, format }] of Object.entries(options)) {
        if (type === "boolean" || format) continue;
        expect(option, `${name} --${option}`).not.toMatch(
          /^(chat|user|payer|creator|sender|receiver|thread)-id$|user-id$|amount|currency|currencies/
        );
      }
    }
  });
});

describe("parseOptions", () => {
  const options = (name: string) =>
    COMMANDS.find((c) => c.name === name)!.options;
  const create = (...args: string[]) =>
    parseOptions(args, {
      ...options("create-expense"),
      ...Object.fromEntries(
        Object.entries(options("create-expense")).map(([k, v]) => [
          k,
          { ...v, required: false },
        ])
      ),
    });

  it.each([
    ["--categry", "--category"],
    ["--categoryId", "--category"],
    ["--dat", "--date"],
    ["--curency", "--currency"],
    ["--descripton", "--description"],
    ["--payerId", "--payer-id"],
  ])("%s suggests %s", (typed, meant) => {
    expect(() => create(typed, "x")).toThrow(`Did you mean ${meant}?`);
  });

  it("suggests nothing for a name that is not close", () => {
    expect(() => create("--zzz", "x")).toThrow(
      /^Unknown option --zzz\. Accepted options: /
    );
  });

  it("keeps negative IDs, tidies currencies, lists and choices", () => {
    expect(
      create(
        ...["--chat-id", "-100", "--currency", " sgd", "--split-mode", "equal"],
        ...["--participant-ids", "1, 2", "--amount", "12.50"]
      )
    ).toEqual({
      "chat-id": "-100",
      currency: "SGD",
      "split-mode": "EQUAL",
      "participant-ids": "1,2",
      amount: "12.50",
    });
    expect(
      parseOptions(["--currencies", "usd, SGD"], options("get-debts"))
    ).toEqual({ currencies: "USD,SGD" });
  });

  it.each([
    ["--participant-ids", "1,2,"],
    ["--amount", "0"],
    ["--amount", "-5"],
    ["--amount", "12abc"],
    ["--chat-id", "abc"],
    ["--currency", "dollars"],
    ["--split-mode", "HALF"],
    ["--category", "food"],
  ])("refuses %s %s", (option, value) => {
    expect(() => create(option, value)).toThrow(`${option} must be`);
  });

  it("reads true and false in any case, and nothing else", () => {
    const read = (value: string) =>
      parseOptions(
        ["--notify-on-expense", value],
        options("update-chat-settings")
      );
    expect(read("True")).toEqual({ "notify-on-expense": "true" });
    expect(() => read("yes")).toThrow("must be true or false");
  });

  it("refuses an option given twice, and a value on a switch", () => {
    expect(() => create("--amount", "1", "--amount", "2")).toThrow(
      "more than once"
    );
    expect(() =>
      parseOptions(["--user", "1", "--yes=false"], options("settle-all-with"))
    ).toThrow("takes no value");
  });

  it("takes a value that starts with dashes after an equals sign", () => {
    expect(create("--description=--draft")).toEqual({ description: "--draft" });
  });

  it("names a required option that is missing", () => {
    expect(() => parseOptions([], options("get-expense"))).toThrow(
      "--expense-id is required"
    );
  });
});

describe("the built CLI", () => {
  let server: Server;
  let url: string;
  let requests: string[] = [];
  let replies: Record<string, unknown> = {};

  beforeAll(async () => {
    server = createServer((req, res) => {
      const path = new URL(req.url!, "http://x").pathname.split("/").at(-1)!;
      requests.push(path);
      req.resume();
      const body = path
        .split(",")
        .map((p) => ({ result: { data: { json: replies[p] ?? null } } }));
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(body));
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/trpc`;
  });
  afterAll(() => {
    server.close();
  });
  beforeEach(() => {
    requests = [];
    replies = {};
  });

  /** Not spawnSync, which would stop the server above from answering. */
  const banana = (...args: string[]) =>
    new Promise<{ code: number | null; stdout: string; stderr: string }>(
      (done) => {
        const child = spawn("node", ["dist/cli.js", ...args], {
          env: {
            ...process.env,
            BANANA_SPLIT_API_KEY: "test",
            BANANA_SPLIT_API_URL: url,
          },
        });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (chunk) => (stdout += chunk));
        child.stderr.on("data", (chunk) => (stderr += chunk));
        child.on("close", (code) => done({ code, stdout, stderr }));
      }
    );

  it("refuses a misspelt option without sending anything", async () => {
    const { code, stdout, stderr } = await banana(
      ...["delete-expense", "--expense-id", "x", "--chatid", "1"]
    );
    expect(code).toBe(1);
    expect(stdout).toBe("");
    expect(JSON.parse(stderr)).toMatchObject({
      error: "invalid_option",
      command: "delete-expense",
    });
    expect(requests).toEqual([]);
  });

  it("prints a large result in full to a slow pipe", async () => {
    replies["chat.getAllChats"] = Array.from({ length: 20000 }, (_, id) => ({
      id,
      title: "A group with quite a long name",
    }));
    const child = spawn("node", ["dist/cli.js", "list-chats"], {
      env: {
        ...process.env,
        BANANA_SPLIT_API_KEY: "test",
        BANANA_SPLIT_API_URL: url,
      },
    });
    await new Promise((done) => setTimeout(done, 800));
    let stdout = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    await new Promise((done) => child.on("close", done));
    expect(JSON.parse(stdout)).toHaveLength(20000);
  });

  it("says that an expense does not exist", async () => {
    const { code, stderr } = await banana("get-expense", "--expense-id", "x");
    expect(code).toBe(1);
    expect(JSON.parse(stderr).message).toBe("expense x not found");
  });

  it("prints the settle-all-with preview as one JSON value", async () => {
    replies["expenseShare.getMyCounterpartyBalances"] = {
      counterparties: [{ userId: 5, groups: [{}, {}] }],
    };
    const { code, stdout } = await banana("settle-all-with", "--user", "5");
    expect(code).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ preview: true, userId: 5 });
    expect(requests).toEqual(["expenseShare.getMyCounterpartyBalances"]);
  });

  it.each([
    [
      ["help", "creat-expense"],
      "Unknown command: creat-expense. Did you mean create-expense?",
    ],
    [["creat-expense", "--help"], "Did you mean create-expense?"],
    [["me", "settle-all-with"], "Did you mean settle-all-with?"],
  ])("%j", (args, message) => {
    const { status, stderr } = spawnSync("node", ["dist/cli.js", ...args], {
      encoding: "utf8",
    });
    expect(status).toBe(1);
    expect(JSON.parse(stderr).message).toContain(message);
  });
});
