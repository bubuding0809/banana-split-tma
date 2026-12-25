import { adminProcedure } from "../../trpc.js";
import { listReminders } from "../wrapped/reminders.js";

/** Who the New Year reminder would go to. Sends nothing. */
export default adminProcedure.query(({ ctx }) => listReminders(ctx.db));
