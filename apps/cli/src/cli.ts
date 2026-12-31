import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chatCommands } from "./commands/chat.js";
import { expenseCommands } from "./commands/expense.js";
import { settlementCommands } from "./commands/settlement.js";
import { transferCommands } from "./commands/transfer.js";
import { snapshotCommands } from "./commands/snapshot.js";
import { currencyCommands } from "./commands/currency.js";
import { reminderCommands } from "./commands/reminder.js";
import { meCommands } from "./commands/me.js";
import { categoryCommands } from "./commands/category.js";
import { recurringCommands } from "./commands/recurring.js";
import type { Command, CommandOption } from "./commands/types.js";
import { resolveApiKey, resolveApiUrl, writeConfigFile } from "./config.js";
import { createTrpcClient } from "./client.js";
import { ArgsError, closest, parseOptions } from "./args.js";
import { success, error, writeInFull } from "./output.js";

const ALL_COMMANDS: Command[] = [
  ...chatCommands,
  ...expenseCommands,
  ...settlementCommands,
  ...transferCommands,
  ...snapshotCommands,
  ...currencyCommands,
  ...reminderCommands,
  ...meCommands,
  ...categoryCommands,
  ...recurringCommands,
];

const SETUP_COMMANDS = ["help", "login", "install-skill"];

const GLOBAL_OPTIONS = {
  "api-key": {
    type: "string" as const,
    description: "API key for authentication",
  },
  "api-url": { type: "string" as const, description: "Override API base URL" },
};

/** Reads the options of a command, or prints what is wrong with them. */
function readOptions(
  command: string,
  args: string[],
  options: Record<string, CommandOption>
) {
  try {
    return parseOptions(args, options);
  } catch (err) {
    if (err instanceof ArgsError) {
      return error(err.category, err.message, command);
    }
    throw err;
  }
}

function unknownCommand(name: string, next?: string): never {
  const names = [...SETUP_COMMANDS, ...ALL_COMMANDS.map((cmd) => cmd.name)];
  // `banana me list-my-balances`: the word after it is the command.
  const meant = next && names.includes(next) ? next : closest(name, names);
  const hint = meant ? ` Did you mean ${meant}?` : "";
  return error(
    "unknown_command",
    `Unknown command: ${name}.${hint} Run 'banana help' to see available commands.`
  );
}

function showHelp(): never {
  const commands = ALL_COMMANDS.map((cmd) => ({
    name: cmd.name,
    description: cmd.description,
  }));

  const globalOptions = Object.entries(GLOBAL_OPTIONS).map(([name, opt]) => ({
    name: `--${name}`,
    type: opt.type,
    description: opt.description,
  }));

  return success({
    name: "banana",
    description: "Agent-first CLI for Banana Split expense tracking API",
    agent_instructions:
      "To see detailed options, required fields, and examples for a specific command, run: banana <command> --help",
    commands: [
      { name: "help", description: "Show this help information" },
      {
        name: "login",
        description: "Save API key to config file",
      },
      {
        name: "install-skill",
        description:
          "Output Agent Skills spec skill path for AI agent integration",
      },
      ...commands,
    ],
    globalOptions,
  });
}

function handleLogin(args: string[]): never {
  const values = readOptions("login", args, GLOBAL_OPTIONS);

  const apiKey = values["api-key"] as string | undefined;
  if (!apiKey) {
    return error("missing_option", "--api-key is required", "login");
  }

  const config: { apiKey: string; apiUrl?: string } = { apiKey };
  const apiUrl = values["api-url"] as string | undefined;
  if (apiUrl) {
    config.apiUrl = apiUrl;
  }

  writeConfigFile(config);
  return success({ ok: true, message: "API key saved to ~/.bananasplit.json" });
}

function handleInstallSkill(): never {
  const skillDir = new URL("../skills/banana-cli", import.meta.url);
  const skillPath = fileURLToPath(skillDir);
  if (!existsSync(skillPath)) {
    return error(
      "unexpected_error",
      `Skill directory not found at ${skillPath}. Package may be corrupted — try reinstalling.`
    );
  }
  return success({
    skill_path: skillPath,
    skill_name: "banana-cli",
    hint: "Copy this directory to your agent's skills location",
  });
}

async function main(): Promise<never> {
  writeInFull();
  const args = process.argv.slice(2);
  const commandName = args[0];

  // Handle global help: no args, or just "help" or "--help"
  if (
    !commandName ||
    (commandName === "help" && args.length === 1) ||
    (commandName === "--help" && args.length === 1)
  ) {
    return showHelp();
  }

  // Handle command-specific help
  if (
    args.includes("--help") ||
    args.includes("-h") ||
    commandName === "help"
  ) {
    const targetCommandName = commandName === "help" ? args[1] : commandName;
    const command = ALL_COMMANDS.find((cmd) => cmd.name === targetCommandName);
    if (command) {
      return success({
        command: command.name,
        description: command.description,
        agentGuidance: command.agentGuidance,
        examples: command.examples,
        options: Object.entries(command.options).map(([name, opt]) => ({
          name: `--${name}`,
          type: opt.type,
          description: opt.description,
          oldNames: opt.aliases?.map((alias) => `--${alias}`),
          required: opt.required,
          default: opt.default,
        })),
      });
    }
    if (targetCommandName && !SETUP_COMMANDS.includes(targetCommandName)) {
      return unknownCommand(
        targetCommandName,
        args[args.indexOf(targetCommandName) + 1]
      );
    }
    if (commandName !== "login" && commandName !== "install-skill") {
      return showHelp();
    }
  }

  // Handle login separately (no auth needed)
  if (commandName === "login") {
    return handleLogin(args.slice(1));
  }

  // Handle install-skill (no auth needed)
  if (commandName === "install-skill") {
    readOptions("install-skill", args.slice(1), {});
    return handleInstallSkill();
  }

  // --- Regular command dispatch ---
  const command = ALL_COMMANDS.find((cmd) => cmd.name === commandName);
  if (!command) return unknownCommand(commandName, args[1]);

  const {
    "api-key": apiKeyFlag,
    "api-url": apiUrlFlag,
    ...commandValues
  } = readOptions(command.name, args.slice(1), {
    ...command.options,
    ...GLOBAL_OPTIONS,
  });

  const apiKey = resolveApiKey(apiKeyFlag as string | undefined);
  if (!apiKey) {
    return error(
      "auth_error",
      "No API key found. Set via --api-key, BANANA_SPLIT_API_KEY env var, or run: banana login --api-key <key>"
    );
  }

  const apiUrl = resolveApiUrl(apiUrlFlag as string | undefined);

  const trpc = createTrpcClient(apiKey, apiUrl);

  return command.execute(commandValues, trpc) as Promise<never>;
}

main().catch((err) => {
  error("unexpected_error", err instanceof Error ? err.message : String(err));
});
