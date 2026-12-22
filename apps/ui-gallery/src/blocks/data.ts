/** Shared fake data. Never use real names, usernames, phone numbers or photos. */
export interface Person {
  id: string;
  name: string;
  short: string;
  username: string;
}
export const ME: Person = {
  id: "me",
  name: "You",
  short: "Y",
  username: "you_example",
};
export const PEOPLE: Person[] = [
  { id: "alex", name: "Alex Carter", short: "A", username: "alex_example" },
  { id: "sam", name: "Sam Wilson", short: "S", username: "sam_example" },
  { id: "jamie", name: "Jamie Lee", short: "J", username: "jamie_example" },
];
export const MEMBERS = [ME, ...PEOPLE];
export const person = (id: string) => MEMBERS.find((p) => p.id === id) ?? ME;
export interface Category {
  id: string;
  emoji: string;
  title: string;
  color: string;
}
export const CATEGORIES: Category[] = [
  { id: "food", emoji: "🍜", title: "Food", color: "#ff9500" },
  { id: "transport", emoji: "🚕", title: "Transport", color: "#ffcc00" },
  { id: "stay", emoji: "🏨", title: "Stay", color: "#5856d6" },
  { id: "fun", emoji: "🎟️", title: "Fun", color: "#ff2d55" },
  { id: "groceries", emoji: "🛒", title: "Groceries", color: "#34c759" },
  { id: "coffee", emoji: "☕", title: "Coffee", color: "#a2845e" },
  { id: "home", emoji: "🏠", title: "Home", color: "#5ac8fa" },
  { id: "other", emoji: "✨", title: "Other", color: "#8e8e93" },
];
export const category = (id: string) =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[7]!;
export interface Group {
  id: string;
  name: string;
  emoji: string;
  members: number;
  net: number;
}
export const GROUPS: Group[] = [
  { id: "japan", name: "Japan Trip", emoji: "🍌", members: 4, net: -74.7 },
  { id: "flat", name: "Flat 12B", emoji: "🏠", members: 3, net: 118.4 },
  { id: "lunch", name: "Lunch Club", emoji: "🥗", members: 6, net: -12.9 },
  { id: "band", name: "Garage Band", emoji: "🎸", members: 5, net: 0 },
];
export const GROUP = GROUPS[0]!;
export interface Expense {
  id: string;
  title: string;
  cat: string;
  payer: string;
  date: string;
  day: string;
  amount: number;
  currency: string;
  myShare: number;
  split: string;
  recurring?: boolean;
}
/** myShare: signed effect on your balance (negative = you owe). */
export const EXPENSES: Expense[] = [
  {
    id: "e1",
    title: "Ramen dinner",
    cat: "food",
    payer: "alex",
    date: "14 Dec 2026",
    day: "14 Dec",
    amount: 98,
    currency: "SGD",
    myShare: -24.5,
    split: "Equally",
  },
  {
    id: "e2",
    title: "Airport taxi",
    cat: "transport",
    payer: "me",
    date: "14 Dec 2026",
    day: "14 Dec",
    amount: 46.8,
    currency: "SGD",
    myShare: 35.1,
    split: "Equally",
  },
  {
    id: "e3",
    title: "Hotel, two nights",
    cat: "stay",
    payer: "sam",
    date: "13 Dec 2026",
    day: "13 Dec",
    amount: 52000,
    currency: "JPY",
    myShare: -13000,
    split: "Equally",
  },
  {
    id: "e4",
    title: "Museum tickets",
    cat: "fun",
    payer: "me",
    date: "12 Dec 2026",
    day: "12 Dec",
    amount: 60,
    currency: "SGD",
    myShare: 45,
    split: "Shares",
  },
  {
    id: "e5",
    title: "Coffee run",
    cat: "coffee",
    payer: "jamie",
    date: "12 Dec 2026",
    day: "12 Dec",
    amount: 25.6,
    currency: "SGD",
    myShare: -6.4,
    split: "Exact",
  },
  {
    id: "e6",
    title: "Pocket WiFi",
    cat: "other",
    payer: "alex",
    date: "11 Dec 2026",
    day: "11 Dec",
    amount: 36,
    currency: "SGD",
    myShare: -9,
    split: "Equally",
    recurring: true,
  },
];
export const expense = (id: unknown) =>
  EXPENSES.find((e) => e.id === id) ?? EXPENSES[0]!;
export const CURRENCIES = [
  ["🇸🇬", "SGD", "Singapore Dollar"],
  ["🇯🇵", "JPY", "Japanese Yen"],
  ["🇺🇸", "USD", "US Dollar"],
  ["🇪🇺", "EUR", "Euro"],
  ["🇬🇧", "GBP", "British Pound"],
  ["🇲🇾", "MYR", "Malaysian Ringgit"],
  ["🇹🇭", "THB", "Thai Baht"],
] as const;
export const fmt = (n: number, currency = "SGD") =>
  new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(Math.abs(n));
export const signed = (n: number, currency = "SGD") =>
  `${n < 0 ? "−" : n > 0 ? "+" : ""}${fmt(n, currency)}`;
