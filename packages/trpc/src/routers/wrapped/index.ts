import { createTRPCRouter } from "../../trpc.js";
import getMyWrapped from "./getMyWrapped.js";
import getNews from "./getNews.js";
import getStatus from "./getStatus.js";

export const wrappedRouter = createTRPCRouter({
  getMyWrapped,
  getNews,
  getStatus,
});
