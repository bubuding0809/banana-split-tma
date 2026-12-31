# Changelog

All notable changes to `@banananasplitz/cli` are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.24.0] - 2026-12-31

### Changed

- People, groups and currencies have the same option names everywhere. The old names keep working, and `--help` lists them under `oldNames`.
  - `create-transfer`: `--from-chat-id`, `--to-chat-id`, `--debtor-id` and `--creditor-id` (were `--from-chat`, `--to-chat`, `--debtor`, `--creditor`).
  - `send-debt-reminder`: `--debtor-id` (was `--debtor-user-id`).
  - `settle-all-with` and `get-combine-plan`: `--user-id` (was `--user`).
  - `list-counterparty-balances`: `--base-currency` (was `--base`).
- Giving an old and a new name of the same option is an error.

## [0.23.0] - 2026-12-31

### Added

- `settle-all-debts` without `--balances` previews everything the sender owes the receiver, and `--yes` saves it.
- `send-debt-reminder --creditor-id`, for keys that do not belong to a person.

### Changed

- With a user-level API key, these only work for the user's own debts, as in the MCP:
  - `create-settlement`, `settle-all-debts` and `create-transfer` need the user to be one of the two people.
  - `send-debt-reminder` is only for money owed to the user.
- `send-debt-reminder` looks up the names, the topic and the amount, and only needs `--debtor-user-id`. `--amount` is refused if it is not what is owed now. The result is an object with `messageId`, `amount` and `currency` instead of only the message ID.
- `--debtor-name`, `--debtor-username`, `--creditor-name` and `--thread-id` are still accepted but no longer used, here and in `settle-all-debts`. The result has a `note` that says so.
- With a user-level API key, the creator of an expense or snapshot is always the user. It used to be the payer unless `--creator-id` was given. Any other `--creator-id`, or `creatorId` in a bulk file, is refused.
- `create-snapshot` no longer needs `--creator-id` with a user-level API key.
- Settlements and reminders are refused for a group the user is not in.

## [0.22.0] - 2026-12-31

### Changed

- A weekly or other recurring expense runs in the group's timezone unless `--recurrence-timezone` is given. It used to take the timezone of the computer that ran the command.
- Dates must be `YYYY-MM-DD` or an ISO 8601 time. Other spellings, e.g. `4 Mar 2026`, and days that do not exist, e.g. `2026-02-31`, are errors.
- A time without an offset is read in the group's timezone, not in that of the computer.

### Fixed

- A plain day, e.g. `--date 2026-03-04`, is that day in the group's timezone. It used to be midnight in UTC, so in Singapore today was refused as a future date until 8 AM.
- `--recurrence-end-date` and `--end-date` include the whole last day. In Singapore they used to end at 8 AM, before the expense is recorded at 9 AM, so the last one was lost.
- A weekly expense without `--recurrence-weekdays` repeats on the weekday of its date in the group's timezone.
- `bulk-update-expenses` no longer reads a `date` of `null` as 1 January 1970. It leaves the date as it is.

## [0.21.0] - 2026-12-31

### Changed

- Input that used to be ignored or guessed at is now an error, and nothing is sent. Scripts that relied on it need a fix:
  - Unknown options, e.g. `--categoryId` (the error names the closest option), stray words, and options given twice.
  - Options without a value. `--amount` with nothing after it used to send an amount of 1.
  - `yes`, `1` and similar for true/false settings. They used to turn the setting off.
  - Values that are not a number, ID, 3-letter currency code, split mode or category ID where one is needed.
  - `update-expense` and `update-chat-settings` with nothing to change.
- `bulk-import-expenses` and `bulk-update-expenses` exit with code 1 when every row failed. The rows are in the error under `result`.
- `get-expense` exits with code 1 for an ID that does not exist. It used to print `null`.
- The preview of `settle-all-with` is one JSON object, with `preview: true` and a `message`.
- Currency codes, split modes and true/false can be typed in any case.

### Fixed

- Large results are no longer cut off when the output goes to a pipe.
- `banana help <command>` and `banana <command> --help` name the unknown command, and suggest the closest one.
- The help and the agent skill no longer show commands and options that do not exist, e.g. `banana me settle-all-with`, `create-snapshot --name` and `settle-all-debts --currency`.

## [0.20.0] - 2026-12-31

### Changed

- `bulk-import-expenses` and `bulk-update-expenses` now reject a row that has an unknown field, before anything is saved, e.g. `row 3: unknown field "categry"` (rows count from 0). These fields used to be ignored silently, so a file with extra keys such as `chatId`, or rows copied from `list-expenses`, must now be trimmed to the accepted fields first.
- The help of both commands lists the accepted row fields. The import help no longer says that rows mirror the `create-expense` options.

### Fixed

- `bulk-import-expenses` and `bulk-update-expenses` now both accept `category` and `categoryId` in a row. Import used to drop `category` and update used to drop `categoryId`, while still reporting success or `noop`. A row where the two differ is an error.
- `"none"` now means no category in `bulk-import-expenses` too, the same as `null`.

## [0.19.0] - 2026-12-28

### Added

- feat: `get-combine-plan` (`--user` optional): suggests how to bring your debts with each person together in one group you use. Shows the debts before and after with a `planId`, and changes nothing.
- feat: `combine-debts` (`--plan-id`): does exactly that plan, all at once. Fails and changes nothing if the balances changed since the plan was made.
- feat: `undo-combine-debts` (`--batch-id`): undoes all transfers of one combine. Fails and changes nothing if the balances changed since.
- `list-transfers` rows have a `batchId` when they were made by combining debts.

All three need a user-level API key.

## [0.18.1] - 2026-12-14

### Changed

- docs: list `delete-expense` (`--expense-id`) and `delete-settlement` (`--settlement-id`, from `list-settlements`) in the `banana-cli` skill and README. The skill flags both as permanent, tells agents to confirm the exact item with the user first, and adds Common Mistake 15 (prefer `update-expense` to fix a wrong expense). Docs-only; no command behavior changed.

## [0.18.0] - 2026-12-13

### Added

- feat: `add-member` (`--chat-id`, plus exactly one of `--username` or `--user-id`) — add an existing Banana Splitz user to a group. `--username` is case-insensitive and the leading `@` is optional; it errors if the username is unknown or ambiguous. The person must already be a Banana Splitz user (opened the bot or mini app once). Works with chat-scoped API keys for their own chat.

## [0.17.3] - 2026-06-10

### Fixed

- fix: `list-my-spending` now computes each month's boundaries in the chat's local timezone (`Chat.timezone`, defaulting to `Asia/Singapore`) instead of fixed UTC. Previously a transaction logged in the early-morning hours of the 1st (e.g. 12:00–07:59 AM SGT, stored as the prior day in UTC) was counted in the wrong month; the backend now converts local month boundaries to UTC per chat before querying. The `--month` help text reflects the local-timezone semantics. Backend/skill metadata only — no command surface change.

## [0.17.2] - 2026-05-29

### Added

- feat: native debt simplification support in `create-transfer` on the backend tRPC router. If the source group has `debtSimplificationEnabled: true`, the transfer amount is validated directly against the simplified debtor-creditor edge in the simplified graph instead of requiring raw/unsimplified edges. The CLI's skill is updated to reflect this seamless integration!

## [0.17.1] - 2026-05-29

### Changed

- docs: add two transfer gotchas to the `banana-cli` skill. (1) Size `create-transfer` from the **direct pairwise balance** (`get-debts`), never from `get-simplified-debts` or the onscreen figure — simplified balances are display-only and can sit above or below the direct edge, so transferring the simplified amount can fail the solvency check. (2) Cross-group offset direction: `--from-chat` is the group where the debt is cleared (debtor must already owe there), `--to-chat` is where it is added; swapping them fails the solvency check, swapping `--debtor`/`--creditor` doubles the liability. Docs-only; no command behavior changed.

## [0.17.0] - 2026-05-29

### Added

- feat: `list-transfers` (`--chat-id`) — list native debt transfers touching a chat; each row carries `direction` (`out` when the chat is the source, `in` when it is the target) and the counterpart group title. Use it to find a transfer id.
- feat: `delete-transfer` (`--transfer-id`) — delete a transfer by ID, reversing it in both groups (the source-chat debt returns, the target-chat debt is removed). Completes the CLI surface alongside `create-transfer`.

## [0.16.0] - 2026-05-29

### Added

- feat: `create-transfer` — relocate an outstanding debt from one chat to another (`--from-chat`, `--to-chat`, `--debtor`, `--creditor`, `--amount`; optional `--currency`, `--description`). Records a native `DebtTransfer` that clears the debt in the source chat and adds it in the target chat without logging consumption expenses in either group, so personal spending metrics stay clean. Requires a user-level API key; the debtor must already owe the creditor at least the amount in the source chat.

## [0.15.0] - 2026-05-13

### Added

- feat: `me list-counterparty-balances` — cross-group totals per person, converted to a single base currency (user-level API key only)
- feat: `me settle-all-with` — clear every shared balance with one user in one transaction; writes one `Settlement` row per non-zero (chat, currency) bucket in native currency (user-level API key only)

## [0.14.0] - 2026-04-30

### Added

- Added support for managing recurring expenses. `create-expense` now accepts recurrence flags (`--recurrence-frequency`, `--recurrence-interval`, `--recurrence-weekdays`, `--recurrence-end-date`, `--recurrence-timezone`) to establish a recurring template alongside the initial expense.
- Introduced a new `recurring` command module containing `list-recurring-expenses`, `get-recurring-expense`, `update-recurring-expense`, and `cancel-recurring-expense` to manage the lifecycles of active subscriptions and scheduled expenses.

## [0.13.0] - 2026-04-23

### Fixed

- `bulk-import-expenses` now honours `categoryId` on each input row. Previously the field was silently dropped by the CLI's row mapper and ignored by the server's `createExpensesBulk` input schema, so imports always landed uncategorised even when the JSON specified a category. Pass `"categoryId": "base:<slug>"` or `"categoryId": "chat:<uuid>"` on a row to set the category at import time; omit or `null` leaves it uncategorised. Matches the precedent set by singular `create-expense --category`.

## [0.12.0] - 2026-04-23

### Added

- `update-chat-settings` now exposes `--notify-on-expense`, `--notify-on-expense-update`, and `--notify-on-settlement`, so notification preferences can be toggled from the CLI. The new `notifyOnExpenseUpdate` column on `Chat` gates singular update-expense notifications and also overrides the `bulk-update-expenses --notify` summary; `notifyOnExpense` now also gates the `bulk-import-expenses --notify` summary, for symmetry with the existing "Expense added" toggle.

### Changed

- Batch summary rows render as per-item MarkdownV2 blockquotes with each field (amount, payer, category, split mode + participant count) on its own ┣/┗ branch. Empty fields drop out of the block and the last present field auto-promotes to ┗.

## [0.11.0] - 2026-04-23

### Changed

- `bulk-update-expenses` now calls a new server-side `trpc.expense.updateExpensesBulk` mutation instead of fanning out client-side sequentially. Rows are processed in parallel on the server with dedup'd validation (single `assertUsersInChat`, single `chatCategory.findMany`) and a single bulk-fetch of the affected expenses. The command output stays the same shape (`{total, succeeded, failed, results, summary?}`) but the batch now completes in roughly one server round-trip instead of N+1. Matches the pattern already used by `bulk-import-expenses`.
- The optional condensed Telegram summary (`--notify`) is now emitted in-process on the server at the end of the batch — no second tRPC round-trip from the CLI, and nothing is sent when every row failed.

## [0.10.0] - 2026-04-22

### Added

- `bulk-update-expenses` command — update many expenses at once from a JSON file. Each row is a partial update keyed by `expenseId`; omitted fields keep their current values (same merge semantics as `update-expense`). Rows are processed sequentially and failures are reported per-row (the batch does not abort on the first error). Useful for re-tagging categories or backfilling metadata across many expenses.
- `--notify` flag on `bulk-update-expenses` and `bulk-import-expenses` — emits a single condensed Telegram summary message after the batch (e.g. "📝 5 expenses updated" with a bullet list of descriptions + amounts + categories). Off by default: both bulk commands now suppress per-row notifications entirely, so agents re-tagging categories across many expenses no longer spam the chat. Backed by a new `trpc.expense.sendBatchExpenseSummary` endpoint.

### Changed

- `update-expense` now supports **partial updates** — only `--expense-id` is required. Any omitted field (`--payer-id`, `--description`, `--amount`, `--split-mode`, `--participant-ids`, `--currency`, `--date`, `--category`) falls back to the expense's current value fetched via `get-expense`. This prevents accidental data loss when updating a single field (e.g. category) on an expense with a non-EQUAL split.

## [0.9.0] - 2026-04-22

### Added

- `list-categories` command — pass-through wrapper around `category.listByChat`; returns base + custom categories with `id`, `emoji`, `title`, `kind`, `hidden`, and `sortOrder`.
- `--category <id>` flag on `create-expense` — tags the new expense with a category (`base:<slug>` or `chat:<uuid>`). Omit for uncategorized.
- `--category <id>` flag on `update-expense` — tri-state: omit leaves the category unchanged, `--category none` clears it, any other value sets it (server validates the id prefix).

## [0.8.1] - 2026-04-20

### Fixed

- Release pipeline: the 0.8.0 tarball shipped with `@repo/categories: "workspace:*"` in `dependencies`, which npm rejects with `Unsupported URL Type "workspace:"`. Moved all workspace packages into `devDependencies` (tsup's `noExternal: [/.*/]` already inlines them into `dist/cli.js`, so consumers don't need them installed). Also switched CI to `pnpm publish` as defense in depth — it rewrites `workspace:*` to pinned versions at pack time, so any future workspace dep accidentally listed as a runtime dep won't leak the protocol string into the registry.

## [0.8.0] - 2026-04-20

### Added

- Expense category display: each expense row shows the category emoji + title when present (via the new `categoryLabel` field in `list-expenses` output).
- `--category <id>` filter on `list-expenses`. Accepts `base:<slug>` for base categories and `chat:<uuid>` for custom per-chat categories. Expenses with no category (including settlement-style rows) are never filtered out.

## [0.7.4] - 2026-04-20

### Changed

- Internal: tightened `createTrpcClient` return type annotation to the explicit `TRPCClient<AppRouter>` to unblock downstream packages consuming new tRPC procedures in the broadcast history feature (no runtime behavior change).

## [0.7.3] - 2026-04-20

### Changed

- CI: `publish-cli` now runs on Node 24 (which ships with npm 11+). Removed the explicit `npm install -g npm@latest` workaround introduced in 0.7.2.

## [0.7.2] - 2026-04-20

### Fixed

- Release pipeline: upgrade npm to 11+ before `npm publish` so OIDC-based Trusted Publishing authenticates against the registry correctly. 0.7.1 was a failed publish (sigstore provenance signed but registry rejected the empty auth header).

## [0.7.0] - 2026-04-20

### Added

- `list-my-balances` — outstanding balances across every chat the caller is a member of, with per-currency net and counterparty breakdown. Requires a user-level API key.
- `list-my-spending --month YYYY-MM` — caller's share of expenses per chat for a given UTC month, with per-currency totals. Requires a user-level API key.

### Changed

- Refactor: extracted pairwise-net math from `getBulkChatDebts` into a shared `chatBalances` helper in `@dko/trpc`. Behavior identical; enables reuse by the new cross-chat procedures.

## [0.6.0] - 2026-03-16

### Notes

- Version was live on npm with prior CLI contents before the 0.7.0 cross-chat work landed. No changelog was maintained at the time; this entry is retroactive for continuity.

[Unreleased]: https://github.com/bubuding0809/banana-split-tma/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/bubuding0809/banana-split-tma/releases/tag/v0.8.0
[0.7.3]: https://github.com/bubuding0809/banana-split-tma/releases/tag/v0.7.3
[0.7.2]: https://github.com/bubuding0809/banana-split-tma/releases/tag/v0.7.2
[0.7.0]: https://github.com/bubuding0809/banana-split-tma/releases/tag/v0.7.0
[0.6.0]: https://github.com/bubuding0809/banana-split-tma/releases/tag/v0.6.0
