import { createTRPCRouter } from "../../trpc.js";
import countWrapped from "./countWrapped.js";
import getMyWrapped from "./getMyWrapped.js";
import getNews from "./getNews.js";
import getStatus from "./getStatus.js";

export const wrappedRouter = createTRPCRouter({
  countWrapped,
  getMyWrapped,
  getNews,
  getStatus,
});
