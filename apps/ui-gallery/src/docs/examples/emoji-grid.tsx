import { useState } from "react";
import { EmojiGrid } from "@repo/ui/components/emoji-grid";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";

const OPTIONS = [
  { emoji: "🍜", name: "noodles" },
  { emoji: "🚕", name: "taxi" },
  { emoji: "🏨", name: "hotel" },
  { emoji: "🛒", name: "shopping cart" },
  { emoji: "☕", name: "coffee" },
];

export default function Example() {
  const [emoji, setEmoji] = useState("🍜");
  return (
    <Section>
      <SectionHeader>Picked: {emoji}</SectionHeader>
      <SectionContent>
        <EmojiGrid
          aria-label="Emoji"
          options={OPTIONS}
          value={emoji}
          onValueChange={setEmoji}
        />
      </SectionContent>
    </Section>
  );
}
