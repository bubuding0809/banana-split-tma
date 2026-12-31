import { TRPCClientError } from "@trpc/client";
import { z } from "zod";

export interface ToolResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export const textResult = (text: string, isError = false): ToolResult => ({
  content: [{ type: "text" as const, text }],
  ...(isError ? { isError: true } : {}),
});

/**
 * Tool annotations. `openWorldHint` marks tools that reach people or services
 * outside Banana Splitz, which here mostly means posting to Telegram.
 */
export const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Only adds data. Calling it twice adds the data twice. */
export const ADDS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;

/** Overwrites existing data. Calling it twice changes nothing more. */
export const OVERWRITES = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Removes data for good. */
export const DELETES = OVERWRITES;

/** Added to the above when other people get a Telegram message. */
export const MESSAGES_PEOPLE = { openWorldHint: true } as const;

/** Turns whatever the API said into one readable line or two. */
export function readableMessage(message: string): string {
  // tRPC reports invalid input as a JSON list of zod issues.
  if (message.trimStart().startsWith("[")) {
    try {
      const issues = z
        .array(
          z.object({
            message: z.string(),
            path: z.array(z.union([z.string(), z.number()])).default([]),
          })
        )
        .parse(JSON.parse(message));
      return issues
        .map((i) =>
          i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message
        )
        .join("; ");
    } catch {
      // Not a list of issues, so show it as it is.
    }
  }
  // Database errors quote source code and file paths.
  if (/prisma|\n\s+at /i.test(message)) {
    return "Banana Splitz could not complete this. Please try again.";
  }
  return message;
}

/**
 * Checks a tool's input as usual, but says in words what is wrong with it. The
 * MCP library shows the message of zod's error, which is a list in JSON.
 */
export function readableInput<T extends z.ZodRawShape>(
  shape: T
): z.ZodObject<T, "strict"> {
  // Strict, or a misspelt input would be dropped and the call still succeed.
  const schema = z.object(shape).strict();
  const check = schema.safeParseAsync;
  schema.safeParseAsync = async (...args) => {
    const result = await check(...args);
    if (!result.success) {
      const message = readableMessage(result.error.message);
      Object.defineProperty(result.error, "message", { value: message });
    }
    return result;
  };
  return schema;
}

export function readableError(error: unknown): string {
  if (!(error instanceof Error)) return readableMessage(String(error));
  if (!(error instanceof TRPCClientError)) {
    return readableMessage(error.message);
  }
  const parsed = z
    .object({ code: z.string(), requestId: z.string().optional() })
    .safeParse(error.data);
  // Without data the reply never came from the API's own error handling.
  if (!error.data) {
    return "Could not reach Banana Splitz. Please try again in a moment.";
  }
  const text = readableMessage(error.message);
  return parsed.data?.code === "INTERNAL_SERVER_ERROR" && parsed.data.requestId
    ? `${text} (Reference: ${parsed.data.requestId})`
    : text;
}

/**
 * Wraps an MCP tool handler with consistent error handling.
 * Catches errors and returns them in the standard MCP error format
 * with `isError: true` so LLMs can distinguish errors from empty results.
 */
export function toolHandler<TArgs>(
  toolName: string,
  fn: (args: TArgs) => Promise<string | ToolResult>
): (args: TArgs) => Promise<ToolResult> {
  return async (args: TArgs) => {
    try {
      const result = await fn(args);
      return typeof result === "string" ? textResult(result) : result;
    } catch (error) {
      return textResult(`Error in ${toolName}: ${readableError(error)}`, true);
    }
  };
}
