import createUser from "./createUser.js";
import getUser from "./getUser.js";
import getMe from "./getMe.js";
import setBotCanMessage from "./setBotCanMessage.js";
import updateUser from "./updateUser.js";

export const userRouter = {
  getUser,
  getMe,
  createUser,
  updateUser,
  setBotCanMessage,
};
