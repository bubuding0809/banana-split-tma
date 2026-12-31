import { ResultError } from "./errors.js";

/** Custom replacer: BigInt → string for JSON serialization */
function replacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

/**
 * Make writes to a pipe wait until they are done. Otherwise `process.exit`
 * right after printing cuts off output that is larger than the pipe's buffer.
 */
export function writeInFull(): void {
  for (const stream of [process.stdout, process.stderr]) {
    const { _handle: handle } = stream as unknown as {
      _handle?: { setBlocking?: (blocking: boolean) => void };
    };
    handle?.setBlocking?.(true);
  }
}

/** Print success result as JSON to stdout. Exit 0. */
export function success(data: unknown): never {
  console.log(JSON.stringify(data, replacer, 2));
  process.exit(0);
}

/** Print error as JSON to stderr. Exit 1. */
export function error(
  category:
    | "missing_option"
    | "invalid_option"
    | "auth_error"
    | "api_error"
    | "unknown_command"
    | "unexpected_error",
  message: string,
  command?: string,
  result?: unknown
): never {
  const obj: Record<string, unknown> = { error: category, message };
  if (command) obj.command = command;
  if (result !== undefined) obj.result = result;
  console.error(JSON.stringify(obj, replacer, 2));
  process.exit(1);
}

/** Wrap a command handler to catch tRPC/network errors and format them. */
export async function run(
  command: string,
  fn: () => Promise<unknown>
): Promise<never> {
  try {
    const result = await fn();
    return success(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const details = err instanceof ResultError ? err.result : undefined;
    return error("api_error", message, command, details);
  }
}
