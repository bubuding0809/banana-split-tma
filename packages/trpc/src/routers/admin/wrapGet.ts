import { z } from "zod";
import { adminProcedure } from "../../trpc.js";
import { getWrapped, wrappedOutputSchema } from "../wrapped/getMyWrapped.js";

/** One person's Wrapped, to check before it goes out. Every look is logged. */
export default adminProcedure
  .input(z.object({ userId: z.number() }))
  .output(wrappedOutputSchema)
  .query(({ input, ctx }) => {
    ctx.log.info({ target_user_id: input.userId }, "admin.wrap.previewed");
    return getWrapped(input.userId, ctx.db, { preview: true });
  });
