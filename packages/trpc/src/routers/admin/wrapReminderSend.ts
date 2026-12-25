import { z } from "zod";
import { adminProcedure } from "../../trpc.js";
import { sendReminders } from "../wrapped/reminders.js";
import { MAX_SEND } from "../wrapped/sendWraps.js";

export default adminProcedure
  .input(z.object({ userIds: z.array(z.bigint()).min(1).max(MAX_SEND) }))
  .mutation(({ input, ctx }) => sendReminders(ctx, input.userIds));
