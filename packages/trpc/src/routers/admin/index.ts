import { createTRPCRouter } from "../../trpc.js";
import getUsers from "./getUsers.js";
import broadcastMessage from "./broadcastMessage.js";
import broadcastList from "./broadcastList.js";
import broadcastGet from "./broadcastGet.js";
import broadcastRetract from "./broadcastRetract.js";
import broadcastEdit from "./broadcastEdit.js";
import broadcastResend from "./broadcastResend.js";
import broadcastResumeSend from "./broadcastResumeSend.js";
import newHomeList from "./newHomeList.js";
import newHomeSend from "./newHomeSend.js";
import wrapCounts from "./wrapCounts.js";
import wrapGenerate from "./wrapGenerate.js";
import wrapGet from "./wrapGet.js";
import wrapList from "./wrapList.js";
import wrapReminderList from "./wrapReminderList.js";
import wrapReminderSend from "./wrapReminderSend.js";
import wrapSend from "./wrapSend.js";

export const adminRouter = createTRPCRouter({
  getUsers,
  broadcastMessage,
  broadcastList,
  broadcastGet,
  broadcastRetract,
  broadcastEdit,
  broadcastResend,
  broadcastResumeSend,
  newHomeList,
  newHomeSend,
  wrapCounts,
  wrapGenerate,
  wrapGet,
  wrapList,
  wrapReminderList,
  wrapReminderSend,
  wrapSend,
});
