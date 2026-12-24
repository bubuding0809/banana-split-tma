import { createTRPCRouter } from "../../trpc.js";
import disconnect from "./disconnect.js";
import list from "./list.js";

export const connectedAppRouter = createTRPCRouter({ list, disconnect });
