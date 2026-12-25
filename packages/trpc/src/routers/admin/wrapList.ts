import { adminProcedure } from "../../trpc.js";
import { listWraps } from "../wrapped/listWraps.js";

export default adminProcedure.query(({ ctx }) => listWraps(ctx.db));
