import {
  Counterparty,
  ExpenseDetails,
  MoveDebt,
  MultiCurrency,
  Pay,
  Receive,
  SettlementDetails,
  TransactionFilters,
  TransferDetails,
} from "./chat-drawers";
import {
  Group,
  Home,
  InvalidChat,
  NewUser,
  PhoneRequest,
} from "./chat-screens";
import type { Area } from "./shell";

export const area: Area = {
  title: "Home and groups",
  screens: [
    { id: "home", title: "You", source: "Chat/UserPage.tsx", Component: Home },
    {
      id: "group",
      title: "Group",
      source: "Chat/GroupPage.tsx",
      Component: Group,
    },
    {
      id: "new-user",
      title: "New user",
      source: "Chat/NewUserPage.tsx",
      plain: true,
      Component: NewUser,
    },
    {
      id: "invalid-chat",
      title: "Group not found",
      source: "Chat/InvalidChatScreen.tsx",
      plain: true,
      Component: InvalidChat,
    },
    {
      id: "phone-request",
      title: "Phone number request",
      source: "User/RequestPhoneNumberPage.tsx",
      plain: true,
      Component: PhoneRequest,
    },
  ],
  drawers: [
    {
      id: "pay",
      title: "You owe",
      source: "Chat/ToPayModal.tsx",
      Component: Pay,
    },
    {
      id: "receive",
      title: "Owed to you",
      source: "Chat/ToReceiveModal.tsx",
      Component: Receive,
    },
    {
      id: "counterparty",
      title: "Settle Debts?",
      source: "Chat/CounterpartyBalanceSheet.tsx",
      Component: Counterparty,
    },
    {
      id: "multi-currency",
      title: "Settle Debts?",
      source: "Chat/MultiCurrencyBalanceModal.tsx",
      Component: MultiCurrency,
    },
    {
      id: "expense-details",
      title: "Expense",
      source: "Chat/ExpenseDetailsModal.tsx",
      Component: ExpenseDetails,
    },
    {
      id: "settlement-details",
      title: "Payment",
      source: "Chat/SettlementDetailsModal.tsx",
      Component: SettlementDetails,
    },
    {
      id: "transfer-details",
      title: "Transfer",
      source: "Chat/TransferDetailsModal.tsx",
      Component: TransferDetails,
    },
    {
      id: "filters",
      title: "Filters",
      source: "Chat/TransactionFiltersModal.tsx",
      Component: TransactionFilters,
    },
    {
      id: "move-debt",
      title: "Move debt",
      source: "Chat/MoveDebtSheet.tsx",
      Component: MoveDebt,
    },
  ],
};
