import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Command } from "../../cli/src/commands/types.js";
import { connect } from "./helpers.js";

/**
 * CLI commands that need no MCP tool. Add one only with the reason why the
 * people who use the connector do not need it.
 */
const EXCLUDED_COMMANDS: Record<string, string> = {
  // None. Every command that works with data has a tool. `help`, `login` and
  // `install-skill` set up the CLI itself, and live in cli.ts instead of in
  // the commands folder, so this test does not see them.
};

/** Tools that are not named banana_<command>. */
const RENAMED_COMMANDS: Record<string, string> = {
  "get-debts": "banana_get_chat_debts",
};

/** CLI options that the tool calls something else. */
const RENAMED_OPTIONS: Record<string, Record<string, string>> = {
  "update-chat-settings": {
    "debt-simplification": "debt_simplification_enabled",
  },
  "create-expense": {
    "recurrence-frequency": "recurrence",
    "recurrence-interval": "recurrence",
    "recurrence-weekdays": "recurrence",
    "recurrence-end-date": "recurrence",
    "recurrence-timezone": "recurrence",
  },
  // Chat clients have no files to point at, so the rows are the input.
  "bulk-import-expenses": { file: "expenses" },
  "bulk-update-expenses": { file: "expenses" },
  "list-counterparty-balances": { base: "base_currency" },
  "settle-all-with": { user: "user_id", yes: "confirm" },
  "create-transfer": {
    "from-chat": "from_chat_id",
    "to-chat": "to_chat_id",
    debtor: "debtor_id",
    creditor: "creditor_id",
  },
  "settle-all-debts": { yes: "confirm" },
  "send-debt-reminder": { "debtor-user-id": "debtor_id" },
};

/** CLI options that the tool leaves out on purpose. */
const EXCLUDED_OPTIONS: Record<string, string[]> = {
  // The expense and the snapshot already say which group they are in.
  "update-expense": ["chat-id"],
  "update-snapshot": ["chat-id"],
  // Only accepted for old scripts. Looked up from the group's members.
  "settle-all-debts": ["creditor-name", "debtor-name"],
  // The same, and the amount is what is owed now.
  "send-debt-reminder": [
    "debtor-name",
    "debtor-username",
    "creditor-name",
    "amount",
    "thread-id",
  ],
};

const isCommandList = (value: unknown): value is Command[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((v) => typeof v === "object" && v !== null && "execute" in v);

const folder = new URL("../../cli/src/commands/", import.meta.url);

/** Reads the folder, so that a new file of commands is found too. */
async function loadCommands(): Promise<Command[]> {
  const files = readdirSync(folder).filter(
    (f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "types.ts"
  );
  const modules = await Promise.all(
    files.map(
      (f) =>
        import(new URL(f, folder).pathname) as Promise<Record<string, unknown>>
    )
  );
  return modules.flatMap((m) => Object.values(m).filter(isCommandList).flat());
}

describe("MCP tools match the CLI", () => {
  let commands: Command[];
  let tools: Map<string, Set<string>>;

  beforeAll(async () => {
    commands = await loadCommands();
    const { client } = await connect({});
    tools = new Map(
      (await client.listTools()).tools.map((t) => [
        t.name,
        new Set(Object.keys(t.inputSchema.properties ?? {})),
      ])
    );
  });

  const toolFor = (command: string) =>
    RENAMED_COMMANDS[command] ?? `banana_${command.replaceAll("-", "_")}`;

  it("finds every list of commands that the CLI uses", () => {
    const cli = readFileSync(new URL("../cli.ts", folder), "utf8");
    const used = cli.match(/^ {2}\.\.\.\w+Commands,$/gm) ?? [];
    const files = readdirSync(folder).filter(
      (f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "types.ts"
    );
    expect(used.length).toBeGreaterThan(0);
    expect(files).toHaveLength(used.length);
    expect(commands.length).toBeGreaterThanOrEqual(39);
  });

  it("has a tool for every CLI command", () => {
    const missing = commands
      .map((c) => c.name)
      .filter((name) => !(name in EXCLUDED_COMMANDS))
      .filter((name) => !tools.has(toolFor(name)));
    expect(missing).toEqual([]);
  });

  it("has an input for every CLI option", () => {
    const missing = commands
      .filter((c) => !(c.name in EXCLUDED_COMMANDS))
      .flatMap((c) =>
        Object.keys(c.options)
          .filter((o) => !EXCLUDED_OPTIONS[c.name]?.includes(o))
          .filter(
            (o) =>
              !tools
                .get(toolFor(c.name))
                ?.has(RENAMED_OPTIONS[c.name]?.[o] ?? o.replaceAll("-", "_"))
          )
          .map((o) => `${c.name} --${o}`)
      );
    expect(missing).toEqual([]);
  });

  it("only excludes and renames commands and options that exist", () => {
    const options = new Map(
      commands.map((c) => [c.name, Object.keys(c.options)])
    );
    for (const name of [
      ...Object.keys(EXCLUDED_COMMANDS),
      ...Object.keys(RENAMED_COMMANDS),
    ]) {
      expect(options.has(name), name).toBe(true);
    }
    for (const [name, renamed] of Object.entries(RENAMED_OPTIONS)) {
      expect(options.get(name)).toEqual(
        expect.arrayContaining(Object.keys(renamed))
      );
    }
    for (const [name, excluded] of Object.entries(EXCLUDED_OPTIONS)) {
      expect(options.get(name)).toEqual(expect.arrayContaining(excluded));
    }
  });
});
