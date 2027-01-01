import { adminProcedure } from "../../trpc.js";
import { listNewHome } from "../announcements/newHome.js";

/** Who the message about the new home screen would go to. Sends nothing. */
export default adminProcedure.query(({ ctx }) => listNewHome(ctx.db));
