import type { TrpcClient } from "../client.js";

/** What a value must look like. Checked for every command in args.ts. */
export type OptionFormat =
  | "id"
  | "ids"
  | "amount"
  | "currency"
  | "currencies"
  | "boolean"
  | "category"
  | "date";

export interface CommandOption {
  type: "string" | "boolean";
  format?: OptionFormat;
  /** The only values accepted. Case does not matter. */
  choices?: readonly string[];
  description: string;
  /** Old names that still work. The command only sees the new one. */
  aliases?: readonly string[];
  required?: boolean;
  default?: string | boolean;
}

export interface Command {
  name: string;
  description: string;
  agentGuidance?: string;
  examples?: string[];
  options: Record<string, CommandOption>;
  execute: (
    opts: Record<string, string | boolean | string[] | undefined>,
    trpc: TrpcClient
  ) => Promise<unknown>;
}
