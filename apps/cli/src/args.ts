import { parseArgs } from "node:util";
import { DATE_FORMAT, isDate } from "./dates.js";
import type { CommandOption, OptionFormat } from "./commands/types.js";

type Values = Record<string, string | boolean>;

/** A mistake in what was typed, found before anything is sent. */
export class ArgsError extends Error {
  constructor(
    readonly category: "missing_option" | "invalid_option",
    message: string
  ) {
    super(message);
  }
}

const letters = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(
        Math.min(
          row[j]! + 1,
          next[j - 1]! + 1,
          row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
        )
      );
    }
    row = next;
  }
  return row[b.length]!;
}

/** The known name that was most likely meant, if one is close enough. */
export function closest(
  name: string,
  known: readonly string[]
): string | undefined {
  const typed = letters(name);
  let best: { name: string; score: number } | undefined;
  for (const candidate of known) {
    const wanted = letters(candidate);
    // `--categoryId` for `--category`, or `--id` for `--expense-id`.
    const partOfOther =
      Math.min(typed.length, wanted.length) >= 2 &&
      (typed.startsWith(wanted) ||
        wanted.startsWith(typed) ||
        wanted.endsWith(typed));
    const distance = editDistance(typed, wanted);
    if (!partOfOther && distance > Math.max(1, Math.ceil(typed.length / 3))) {
      continue;
    }
    const score = partOfOther ? Math.min(distance, 1) : distance;
    if (!best || score < best.score) best = { name: candidate, score };
  }
  return best?.name;
}

const isInteger = (value: string) =>
  /^-?\d+$/.test(value) && Number.isSafeInteger(Number(value));

const CURRENCY = /^[A-Za-z]{3}$/;
const splitList = (value: string) => value.split(",").map((s) => s.trim());

/** Each returns the value to use, or undefined when it is not valid. */
const FORMATS: Record<
  OptionFormat,
  { expected: string; read: (value: string) => string | undefined }
> = {
  id: {
    expected: "a numeric ID",
    read: (v) => (isInteger(v.trim()) ? v.trim() : undefined),
  },
  ids: {
    expected: "comma-separated numeric IDs, e.g. 123,456",
    read: (v) => {
      const ids = splitList(v);
      return ids.every(isInteger) ? ids.join(",") : undefined;
    },
  },
  amount: {
    expected: "a positive number, e.g. 12.50",
    read: (v) =>
      /^\d*\.?\d+$/.test(v.trim()) && Number(v) > 0 ? v.trim() : undefined,
  },
  currency: {
    expected: "a 3-letter currency code, e.g. SGD",
    read: (v) => (CURRENCY.test(v.trim()) ? v.trim().toUpperCase() : undefined),
  },
  currencies: {
    expected: "comma-separated 3-letter currency codes, e.g. USD,SGD",
    read: (v) => {
      const codes = splitList(v);
      return codes.every((c) => CURRENCY.test(c))
        ? codes.join(",").toUpperCase()
        : undefined;
    },
  },
  boolean: {
    expected: "true or false",
    read: (v) => {
      const value = v.trim().toLowerCase();
      return value === "true" || value === "false" ? value : undefined;
    },
  },
  date: {
    expected: DATE_FORMAT,
    read: (v) => (isDate(v) ? v.trim() : undefined),
  },
  category: {
    expected: "base:<slug>, chat:<uuid> or none (see list-categories)",
    read: (v) =>
      /^(base:.+|chat:.+|none)$/.test(v.trim()) ? v.trim() : undefined,
  },
};

/**
 * Reads the options of a command, and throws on anything that would otherwise
 * be ignored or guessed at: unknown, repeated or missing options, missing or
 * empty values, stray words, and values of the wrong kind.
 */
export function parseOptions(
  args: string[],
  options: Record<string, CommandOption>
): Values {
  const newNames = new Map(
    Object.entries(options).flatMap(([name, { aliases = [] }]) =>
      [name, ...aliases].map((typed) => [typed, name] as const)
    )
  );
  // Not strict, because Node's own errors do not say which name was meant.
  const { tokens } = parseArgs({
    args,
    options: Object.fromEntries(
      [...newNames].map(([typed, name]) => [
        typed,
        { type: options[name]!.type },
      ])
    ),
    strict: false,
    tokens: true,
  });

  const names = Object.keys(options);
  const values: Values = {};
  const typedAs: Record<string, string> = {};
  for (const token of tokens) {
    if (token.kind === "option-terminator") continue;
    if (token.kind === "positional") {
      throw new ArgsError(
        "invalid_option",
        `Unexpected "${token.value}". Values go right after an option, and need quotes when they contain spaces.`
      );
    }

    const name = newNames.get(token.name);
    const option = name === undefined ? undefined : options[name];
    if (name === undefined || !option) {
      const meant = closest(token.name, names);
      const hint = meant ? ` Did you mean --${meant}?` : "";
      const accepted = names.map((n) => `--${n}`).join(", ") || "none";
      throw new ArgsError(
        "invalid_option",
        `Unknown option ${token.rawName}.${hint} Accepted options: ${accepted}`
      );
    }
    if (Object.hasOwn(values, name)) {
      const both = [typedAs[name], token.name];
      throw new ArgsError(
        "invalid_option",
        both[0] === both[1]
          ? `--${token.name} is given more than once`
          : `--${both.join(" and --")} are the same option. Give only --${name}.`
      );
    }
    typedAs[name] = token.name;

    if (option.type === "boolean") {
      if (token.value !== undefined) {
        throw new ArgsError(
          "invalid_option",
          `--${token.name} takes no value. Leave it out to turn it off.`
        );
      }
      values[name] = true;
      continue;
    }

    // `--amount --currency SGD`: the next option is not the amount.
    const isNextOption =
      !token.inlineValue && token.value?.startsWith("--") === true;
    if (token.value === undefined || isNextOption) {
      throw new ArgsError("missing_option", `--${token.name} needs a value`);
    }
    if (token.value.trim() === "") {
      throw new ArgsError(
        "invalid_option",
        `--${token.name} is empty. Leave it out if you don't want to set it.`
      );
    }
    if (option.choices) {
      const typed = token.value.trim().toUpperCase();
      if (!option.choices.includes(typed)) {
        throw new ArgsError(
          "invalid_option",
          `--${token.name} must be one of ${option.choices.join(", ")}, not "${token.value}"`
        );
      }
      values[name] = typed;
      continue;
    }
    if (!option.format) {
      values[name] = token.value;
      continue;
    }
    const { expected, read } = FORMATS[option.format];
    const value = read(token.value);
    if (value === undefined) {
      throw new ArgsError(
        "invalid_option",
        `--${token.name} must be ${expected}, not "${token.value}"`
      );
    }
    values[name] = value;
  }

  for (const name of names) {
    if (options[name]?.required && values[name] === undefined) {
      throw new ArgsError("missing_option", `--${name} is required`);
    }
  }
  return values;
}
