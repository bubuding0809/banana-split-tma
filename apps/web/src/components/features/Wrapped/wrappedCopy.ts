import { getDaysInMonth } from "date-fns";
import type { Wrapped } from "./types";

export type Tone = "banana" | "ink" | "paper";

/** One fact: a label, a big value and a sentence that finishes it. */
export interface Slide {
  id: string;
  tone: Tone;
  label: string;
  value: string;
  line: string;
  note?: string;
  /** Bills per month, January first. */
  months?: number[];
}

const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleDateString("en", { month: "long" });

/** Without cents, because nobody remembers a year in cents. */
export const formatWhole = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString("en")}`;
  }
};

export const formatWait = (days: number) =>
  days === 0 ? "Same day" : count(days, "day");

/** The first of the busiest months, 1 to 12. */
export const busiestMonth = (months: number[]) =>
  months.indexOf(Math.max(...months)) + 1;

const totalLine = ({ total, bills, baseCurrency }: Wrapped) => {
  const money = (amount: number) => formatWhole(amount, baseCurrency);
  const { comparison } = total;
  if (comparison?.kind === "lastYear" && comparison.previous > 0) {
    const { fromMonth, toMonth, current, previous } = comparison;
    const change = Math.round((current / previous - 1) * 100);
    const difference =
      Math.abs(change) < 3
        ? "about the same as"
        : change >= 100
          ? `${(current / previous).toFixed(1)} times`
          : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than`;
    return fromMonth === 1
      ? `That is ${difference} last year.`
      : `${monthName(fromMonth)} to ${monthName(toMonth)} came to ${money(current)}, ${difference} the same months last year.`;
  }
  if (comparison?.kind === "group")
    return `In ${comparison.chatTitle} your share was ${money(comparison.mine)}. The others averaged ${money(comparison.othersAverage)}.`;
  return `That is ${money(total.amount / bills)} a bill.`;
};

const monthLine = ({ year, months, bills }: Wrapped) => {
  const month = busiestMonth(months);
  const most = months[month - 1];
  const every = Math.round(getDaysInMonth(new Date(year, month - 1)) / most);
  const pace =
    every <= 1 ? "At least one a day." : `One every ${count(every, "day")}.`;
  return `${most} of your ${count(bills, "bill")}. ${pace}`;
};

/** The story, without the card at the end. Facts we do not have are left out. */
export const wrappedSlides = (data: Wrapped, myId: number): Slide[] => {
  const { year, bills, people, groups, baseCurrency, asOf } = data;
  const { biggestBill, topCategory, topGroup, topPerson } = data;
  const { fronted, settleSpeed } = data;
  const money = (amount: number) => formatWhole(amount, baseCurrency);
  const share = (part: number) => Math.round((part / bills) * 100);

  const slides: (Slide | null | undefined | false)[] = [
    {
      id: "bills",
      tone: "banana",
      label: `Your ${year} in bills`,
      value: bills.toLocaleString("en"),
      line: `bills, split with ${count(people, "person", "people")} in ${count(groups, "group")}.`,
      note: asOf
        ? `Up to ${asOf.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`
        : undefined,
    },
    {
      id: "total",
      tone: "ink",
      label: `Your share, in ${baseCurrency}`,
      value: money(data.total.amount),
      line: totalLine(data),
      note: data.isConverted
        ? "Other currencies are converted at today's rates."
        : undefined,
    },
    {
      id: "month",
      tone: "paper",
      label: "Busiest month",
      value: monthName(busiestMonth(data.months)),
      line: monthLine(data),
      months: data.months,
    },
    topCategory && {
      id: "category",
      tone: "banana",
      label: "Top category",
      value: `${topCategory.emoji} ${topCategory.title}`,
      line: `${money(topCategory.amount)}, or ${topCategory.percent}% of everything you split.`,
    },
    biggestBill && {
      id: "biggest",
      tone: "paper",
      label: "Biggest bill",
      value: money(biggestBill.amount),
      line: `“${biggestBill.description}” in ${biggestBill.chatTitle}. ${
        biggestBill.payer.userId === myId ? "You" : biggestBill.payer.name
      } paid, and your part was ${money(biggestBill.myShare)}.`,
    },
    // With one group there is nothing to pick from.
    groups > 1 && {
      id: "group",
      tone: "banana",
      label: "Most active group",
      value: topGroup.title,
      line: `${count(topGroup.bills, "bill")}, ${share(topGroup.bills)}% of your year.`,
    },
    topPerson && {
      id: "person",
      tone: "paper",
      label: "You split the most with",
      value: topPerson.name,
      line: `${count(topPerson.bills, "bill")} together, out of ${bills.toLocaleString("en")}.`,
    },
    fronted && {
      id: "fronted",
      tone: "ink",
      label: `Who fronted ${fronted.chatTitle}`,
      value: `${fronted.paidPercent}%`,
      line: `of the money came from you. You used ${fronted.usedPercent}% of it.`,
      note:
        fronted.topPayer.userId === myId
          ? "Nobody in the group fronted more."
          : `${fronted.topPayer.name} fronted the most, ${fronted.topPayerPercent}%.`,
    },
    settleSpeed && {
      id: "settle",
      tone: "banana",
      label: "Time to pay people back",
      value: formatWait(settleSpeed.days),
      line:
        settleSpeed.days === settleSpeed.groupDays
          ? `Exactly as long as everyone else in ${settleSpeed.chatTitle}.`
          : `Everyone else in ${settleSpeed.chatTitle}: ${formatWait(settleSpeed.groupDays).toLowerCase()}.`,
    },
  ];
  return slides.filter((slide) => !!slide);
};

/** Lines of the receipt. Amounts are private unless the user adds them. */
export const receiptRows = (
  data: Wrapped,
  showAmounts: boolean
): [label: string, value: string][] => {
  const { topCategory, topPerson, biggestBill, settleSpeed, fronted } = data;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  const rows: ([string, string] | null | false)[] = [
    ["Bills split", data.bills.toLocaleString("en")],
    ["People", data.people.toLocaleString("en")],
    ["Groups", data.groups.toLocaleString("en")],
    ["Busiest month", monthName(busiestMonth(data.months))],
    topCategory && ["Mostly", `${topCategory.emoji} ${topCategory.title}`],
    ["Top group", data.topGroup.title],
    topPerson && ["Usually with", topPerson.name],
    fronted && ["Fronted", `${fronted.paidPercent}% of ${fronted.chatTitle}`],
    settleSpeed && ["Pays back in", formatWait(settleSpeed.days)],
    showAmounts && !!biggestBill && ["Biggest bill", money(biggestBill.amount)],
    showAmounts && [
      `My share (${data.baseCurrency})`,
      money(data.total.amount),
    ],
  ];
  return rows.filter((row) => !!row);
};
