import { Categories, CategoryEdit, CategoryNew } from "./settings-categories";
import { AddMember, EditReminder, RemoveMember } from "./settings-drawers";
import { Developer, TokenName } from "./settings-developer";
import { Organize } from "./settings-organize";
import {
  Account,
  Bot,
  CurrencyPage,
  Hub,
  Members,
  Notifications,
  Reminders,
} from "./settings-pages";
import type { Area } from "./shell";

const source = (name: string) => `Settings/${name}.tsx`;

export const area: Area = {
  title: "Settings",
  screens: [
    {
      id: "settings",
      title: "Settings",
      source: source("SettingsHubPage"),
      plain: true,
      Component: Hub,
    },
    {
      id: "settings-members",
      title: "Members",
      source: source("MembersSubPage"),
      Component: Members,
    },
    {
      id: "settings-currency",
      title: "Currency",
      source: source("CurrencySubPage"),
      Component: CurrencyPage,
    },
    {
      id: "settings-categories",
      title: "Categories",
      source: source("ManageCategoriesPage"),
      Component: Categories,
    },
    {
      id: "settings-category-edit",
      title: "Edit category",
      source: source("EditChatCategoryPage"),
      Component: CategoryEdit,
    },
    {
      id: "settings-category-new",
      title: "New category",
      source: source("EditChatCategoryPage"),
      Component: CategoryNew,
    },
    {
      id: "settings-organize",
      title: "Reorder & hide tiles",
      source: source("OrganizeCategoriesPage"),
      Component: Organize,
    },
    {
      id: "settings-notifications",
      title: "Event alerts",
      source: source("EventAlertsSubPage"),
      Component: Notifications,
    },
    {
      id: "settings-reminders",
      title: "Recurring reminder",
      source: source("RecurringReminderSubPage"),
      Component: Reminders,
    },
    {
      id: "settings-bot",
      title: "AI assistant",
      source: source("BotSettingsSubPage"),
      Component: Bot,
    },
    {
      id: "settings-account",
      title: "Account",
      source: source("AccountSubPage"),
      plain: true,
      Component: Account,
    },
    {
      id: "settings-developer",
      title: "Developer",
      source: source("DeveloperSubPage"),
      Component: Developer,
    },
  ],
  drawers: [
    {
      id: "add-member",
      title: "Add members",
      source: source("AddMemberSheet"),
      Component: AddMember,
    },
    {
      id: "remove-member",
      title: "Remove Jamie?",
      source: source("RemoveMemberSheet"),
      Component: RemoveMember,
    },
    {
      id: "token-name",
      title: "New API token",
      source: source("TokenNameSheet"),
      Component: TokenName,
    },
    {
      id: "edit-reminder",
      title: "Edit Reminder Schedule",
      source: source("EditReminderScheduleModal"),
      Component: EditReminder,
    },
  ],
};
