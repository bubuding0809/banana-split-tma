import { askForNumber, getNumberAsk } from "./askForNumber.js";
import createUser from "./createUser.js";
import enter from "./enter.js";
import getUser from "./getUser.js";
import getMe from "./getMe.js";
import setBotCanMessage from "./setBotCanMessage.js";
import start from "./start.js";
import updateUser from "./updateUser.js";

export const userRouter = {
  getUser,
  getMe,
  createUser,
  updateUser,
  setBotCanMessage,
  start,
  enter,
  getNumberAsk,
  askForNumber,
};
