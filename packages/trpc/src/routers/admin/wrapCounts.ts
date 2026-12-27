import { adminProcedure } from "../../trpc.js";
import { getWrapCounts } from "../wrapped/countWrapped.js";

export default adminProcedure.query(({ ctx }) => getWrapCounts(ctx.db));
