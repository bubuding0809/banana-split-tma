import { createTRPCRouter } from "../../trpc.js";
import getEligibleTransferTargets from "./getEligibleTransferTargets.js";
import getMyBalancesAcrossChats from "./getMyBalancesAcrossChats.js";
import getMyCounterpartyBalances from "./getMyCounterpartyBalances.js";
import getMyGroups from "./getMyGroups.js";
import getMySpendByMonth from "./getMySpendByMonth.js";
import getNetShare from "./getNetShare.js";
import getTotalBorrowed from "./getTotalBorrowed.js";
import getTotalLent from "./getTotalLent.js";
import nudgeCounterparty from "./nudgeCounterparty.js";
import settleAllWithUser from "./settleAllWithUser.js";

export const expenseShareRouter = createTRPCRouter({
  getEligibleTransferTargets,
  getMyBalancesAcrossChats,
  getMyCounterpartyBalances,
  getMyGroups,
  getMySpendByMonth,
  getNetShare,
  getTotalBorrowed,
  getTotalLent,
  nudgeCounterparty,
  settleAllWithUser,
});
