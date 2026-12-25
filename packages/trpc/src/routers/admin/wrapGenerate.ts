import { adminProcedure } from "../../trpc.js";
import { generateWraps } from "../wrapped/generateWraps.js";

/** Works out everybody's year again. Shows and sends nothing to anybody. */
export default adminProcedure.mutation(({ ctx }) => generateWraps(ctx.db));
