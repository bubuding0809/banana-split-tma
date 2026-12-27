import type { BananaName } from "@repo/wrapped/Banana";

interface CategoryBanana {
  banana: BananaName;
  /** What it says when the category is picked. */
  text: string;
}

const BASE: Record<string, CategoryBanana> = {
  "base:food": { banana: "chocolate-dipped", text: "Yum!" },
  "base:transport": { banana: "blowing-bubblegum", text: "Beep beep!" },
  "base:home": { banana: "hugging", text: "Home sweet home!" },
  "base:groceries": { banana: "loving-it", text: "Snacks too, right?" },
  "base:entertainment": { banana: "confetti", text: "Party time!" },
  "base:travel": { banana: "sparkly-eyes", text: "Take me with you!" },
  "base:health": { banana: "flexing", text: "Stay strong!" },
  "base:shopping": { banana: "cash", text: "Treat yourself!" },
  "base:utilities": { banana: "this-is-fine", text: "Bills, bills, bills..." },
  "base:other": { banana: "sarcasm-sign", text: "Very mysterious..." },
};

/** How Banana feels about a category. The group's own ones are all nice. */
export const categoryBanana = (categoryId: string): CategoryBanana =>
  BASE[categoryId] ?? { banana: "loving-it", text: "Nice one!" };
