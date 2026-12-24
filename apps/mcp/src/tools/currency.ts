import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TrpcClient } from "../client.js";
import { READ_ONLY, toolHandler } from "./utils.js";
import * as input from "./schemas.js";

export function registerCurrencyTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_get_exchange_rate",
    {
      title: "Get Exchange Rate",
      description:
        "Get the current exchange rate between two currencies, as Banana Split uses it. " +
        "Use it to compare or convert amounts. It does not change any expense.",
      inputSchema: {
        base_currency: input.currency("The currency to convert from"),
        target_currency: input.currency("The currency to convert to"),
      },
      // Rates come from an outside service when the stored ones are too old.
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    toolHandler(
      "banana_get_exchange_rate",
      async ({ base_currency, target_currency }) => {
        const result = await trpc.currency.getCurrentRate.query({
          baseCurrency: base_currency,
          targetCurrency: target_currency,
        });
        return (
          `**Exchange Rate:**\n` +
          `1 ${result.baseCurrency} = ${result.rate} ${result.targetCurrency}\n` +
          `Last Updated: ${new Date(result.lastUpdated).toISOString()}`
        );
      }
    )
  );
}
