import { z } from "zod";
import {
  agreedCategory,
  buildSuggestPrompt,
  type SuggestExample,
  type SuggestOption,
} from "@repo/categories";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { askWorkersAi, hasWorkersAi } from "../../services/workersAi.js";
import { takeTurn } from "../../utils/rateLimit.js";
import { listByChatHandler } from "./listByChat.js";

const inputSchema = z.object({
  chatId: z.number().transform((v) => BigInt(v)),
  description: z.string().trim().min(1).max(120),
});

const outputSchema = z.object({
  /** Null when the models are not sure, or could not be asked. */
  categoryId: z.string().nullable(),
});

/** They make different mistakes, so what both say is nearly always right. */
const MODELS = [
  {
    id: "@cf/google/gemma-4-26b-a4b-it",
    options: { chat_template_kwargs: { enable_thinking: false } },
  },
  { id: "@cf/aisingapore/gemma-sea-lion-v4-27b-it", options: {} },
];

const EXAMPLES = 12;
/** Enough to find that many different ones. */
const RECENT = 40;

const recentExamples = async (
  chatId: bigint,
  options: readonly SuggestOption[],
  db: Db
): Promise<SuggestExample[]> => {
  const expenses = await db.expense.findMany({
    where: { chatId, categoryId: { not: null } },
    orderBy: { createdAt: "desc" },
    take: RECENT,
    select: { description: true, categoryId: true },
  });
  const titles = new Map(options.map(({ id, title }) => [id, title]));
  const examples = new Map<string, SuggestExample>();
  for (const { description, categoryId } of expenses) {
    const key = description.trim().toLowerCase();
    const categoryTitle = titles.get(categoryId ?? "");
    // The newest one counts.
    if (categoryTitle && !examples.has(key))
      examples.set(key, { description, categoryTitle });
  }
  return [...examples.values()].slice(0, EXAMPLES);
};

export const suggestCategoryHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  log: Record<
    "info" | "warn",
    (fields: Record<string, unknown>, message: string) => void
  >
): Promise<z.infer<typeof outputSchema>> => {
  // The form stays empty either way, so the logs are where to see why.
  if (!hasWorkersAi()) {
    log.warn({}, "category.suggest.notSetUp");
    return { categoryId: null };
  }
  const start = Date.now();

  const { items } = await listByChatHandler({ chatId: input.chatId }, db);
  const options = items.filter(({ hidden }) => !hidden);
  const prompt = buildSuggestPrompt({
    description: input.description,
    options,
    examples: await recentExamples(input.chatId, options, db),
  });
  try {
    const answers = await Promise.all(
      MODELS.map(({ id, options }) => askWorkersAi(id, prompt, options))
    );
    const categoryId = agreedCategory(answers, options);
    log.info(
      { matched: categoryId !== null, duration_ms: Date.now() - start },
      "category.suggest.end"
    );
    return { categoryId };
  } catch (err) {
    // Nobody asked for a suggestion, so nobody needs to hear that it failed.
    log.warn({ err }, "category.suggest.failed");
    return { categoryId: null };
  }
};

// A mutation, because a query would put the description in the address.
export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    const who = ctx.session.user?.id ?? input.chatId;
    if (!takeTurn(`suggest:${who}`, 30, 60_000)) return { categoryId: null };
    return suggestCategoryHandler(input, ctx.db, ctx.log);
  });
