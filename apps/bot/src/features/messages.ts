export const BotMessages = {
  ADD_MEMBER_SELECT_BUTTON: "👤 Select user(s)",
  ADD_MEMBER_CANCEL_BUTTON: "❌ Cancel",
  ADD_MEMBER_START_MESSAGE:
    "👥 Tap below to pick people to add to *{group_title}*\\.\n" +
    "You can choose up to 10 at once\\.",
  ADD_MEMBER_ACK: "Got it ✓",
  ADD_MEMBER_CANCELLED:
    "❌ Cancelled\\. You can start a new add from the app anytime\\.",
  ADD_MEMBER_NOT_A_MEMBER:
    "❌ You can only add members to groups you're a member of.",
  ADD_MEMBER_GROUP_SUMMARY:
    "✅ *New members added* by {adder_mention}\n\nMembers\n{member_list}",
  STATS_CHOOSE_PERIOD: "📊 Choose a period for statistics:",
  STATS_LOADING: "⏳ Crunching numbers for *{period_name}*\\.\\.\\.",
  STATS_CANCELLED: "❌ Statistics cancelled\\.",
  ERROR_STATS_FAILED: "❌ Failed to generate statistics\\.",
  STATS_EMPTY: "No expenses recorded yet\\.",
  STATS_NO_EXPENSES_FOR_PERIOD: "No expenses recorded for *{period_name}*\\.",
  HELP_PRIVATE: `*Just tell me what you spent 🍌*
\`15 lunch\`
\`30000 JPY whiskey\`
\`12 grab yesterday\`

/list shows it all, /stats adds it up\\.`,

  HELP_GROUP: `*Bills go in the app 🍌*
Log one, I split it, you settle up\\.

/summary shows who owes who\\.`,

  ERROR_INVALID_EXPENSE_FORMAT: `❌ *I didn't quite get that*

If you're trying to record an expense, please use this format:
\`15 USD Lunch\``,

  PIN_MESSAGE_GROUP: "*{title}’s bills live here 🍌*",
  PIN_BY_HAND:
    "Pin this one so everyone finds it. Or make me an admin and send /pin again.",

  SUCCESS_OPERATION_CANCELLED: `Current operation cancelled.`,
  ERROR_USER_CHECK_FAILED: `⚠️ Something went wrong checking user, please try again.`,
  ERROR_USER_CREATE_FAILED: `⚠️ Something went wrong creating user, please try again.`,

  PIN_MESSAGE: "🤑 Split your expense leh 🤑",

  ERROR_TOPIC_ONLY: "⚠️ This command can only be used in a topic.",
  SUCCESS_TOPIC_SET:
    "✅ Topic set successfully! I will now use this topic for all messages.",
  ERROR_TOPIC_SET_FAILED: "⚠️ Failed to set topic. Please try again later.",

  ERROR_SUMMARY_GROUP_ONLY:
    "⚠️ The 'summary' command can only be used in group chats.",
  SUMMARY_IN_PROGRESS: "⏳ Generating summary ...",
  SUMMARY_NO_MESSAGE: "💬 {reason}",
  ERROR_SUMMARY_FAILED:
    "⚠️ Failed to generate summary. Please try again later.",

  ERROR_CHASE_PRIVATE_ONLY:
    "⚠️ The 'chase' command is only available in your private chat with the bot",
  CHASE_CHOOSE_USER_BUTTON: "Choose user",
  CHASE_SELECT_USER: "Select user",
  CHASE_REMINDER: "🤬💩REMINDER: FUCKING PAY BACK {from_username} LEH",
  SUCCESS_CHASE_SENT: "✅ Successfully reminded {username} to pay up!",

  LIST_CHOOSE_PERIOD: "Choose a period",
  LIST_CANCELLED: "Cancelled\\.",
  LIST_LOADING: "⏳ Fetching expenses for *{period_name}*\\.\\.\\.",
  LIST_EMPTY:
    "No expenses recorded yet\\. Send a message like `12.50 Lunch` to get started\\!",
  LIST_NO_EXPENSES_FOR_PERIOD: "No expenses found for *{period_name}*\\.",
  ERROR_LIST_FAILED: "⚠️ Failed to fetch expenses. Please try again.",

  BALANCE_HEADER: "*Current Balances*:",
  BALANCE_USER_TEMPLATE:
    "🔵 *{user_mention}* • [🧾𝔹𝕣𝕖𝕒𝕜𝕕𝕠𝕨𝕟🧾]({deep_link_url})\\n> Owes Bubu $10\\n> Owes Shawnn $20\\n",

  EXPENSE_CREATED:
    "🧾 Expense Recorded\n\n> 📝 • {description}\n> 📅 • {date_label}\n\nTotal: {currency} {amount}",
  EXPENSE_PARSE_HINT:
    "💡 To log a personal expense, send a message like:\n" +
    "  `12.50 Lunch`\n" +
    "  `Grab ride 8.90`\n" +
    "  `Coffee 5`\n" +
    "  `15 Dinner yesterday`\n" +
    "  `500 dinner last saturday`\n" +
    "  `25.50 Movie tickets, 2 days ago`",
  ERROR_EXPENSE_CREATE_FAILED: "⚠️ Failed to record expense. Please try again.",
  ERROR_EXPENSE_NOT_REGISTERED:
    "⚠️ You need to /start the bot first before logging expenses.",
  EXPENSE_DELETED: "🗑 *Expense deleted\\.*",
  ERROR_EXPENSE_DELETE_FAILED:
    "⚠️ Failed to delete expense. It may have already been removed.",
};

export const GROUP_JOIN_MESSAGE =
  "🎉 Hello friends, I am here to help your split your expenses!";
export const MIGRATION_MESSAGE_GROUP = `
🔄 *Group Upgraded\\!*

This group has been upgraded to a supergroup\\. The old app button no longer works\\.

*👇 Use this button to access Banana Splitz*
`;
export const GROUP_INSTRUCTION = `
To use me:
1\\. Use /pin to get a persistent button for the app\\.
2\\. Pin that message to the top of the chat\\.
`;
