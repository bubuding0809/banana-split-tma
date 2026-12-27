import { useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { EmojiGrid } from "@repo/ui/components/emoji-grid";
import { Input, SearchInput, Textarea } from "@repo/ui/components/input";
import { NumberPad } from "@repo/ui/components/number-pad";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";

export const InputDemo = () => {
  const [text, setText] = useState("");
  return (
    <>
      <SearchInput
        className="mx-4 mb-6"
        placeholder="Search"
        aria-label="Search"
      />
      <Section>
        <SectionHeader>Details</SectionHeader>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              placeholder="Description"
              aria-label="Description"
              maxLength={60}
              value={text}
              onValueChange={setText}
            />
          </Cell>
          <Cell render={<label />}>
            <CellContent className="flex-none">
              <CellTitle>Phone</CellTitle>
            </CellContent>
            <Input
              className="ml-4 text-right"
              placeholder="Optional"
              inputMode="tel"
            />
          </Cell>
          <Cell render={<label />}>
            <Textarea placeholder="Notes" aria-label="Notes" />
          </Cell>
        </SectionContent>
        <SectionFooter>{text.length}/60 characters</SectionFooter>
      </Section>
      <Section>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              defaultValue="not-an-email"
              aria-label="Email"
              aria-invalid
              aria-describedby="email-error"
            />
          </Cell>
        </SectionContent>
        <SectionFooter id="email-error" className="text-destructive">
          Enter a valid email address
        </SectionFooter>
      </Section>
    </>
  );
};

export const AmountDemo = () => {
  const [dollars, setDollars] = useState("48.60");
  const [yen, setYen] = useState("");
  const [share, setShare] = useState("");
  return (
    <>
      <Section>
        <SectionContent>
          <AmountInput
            aria-label="Amount in dollars"
            value={dollars}
            onValueChange={setDollars}
            currency="SGD"
          />
        </SectionContent>
      </Section>
      <Section>
        <SectionContent>
          <AmountInput
            aria-label="Amount in yen"
            value={yen}
            onValueChange={setYen}
            currency="JPY"
            decimals={0}
          />
        </SectionContent>
      </Section>
      <Section>
        <SectionContent>
          <Cell render={<label />}>
            <CellContent className="flex-none">
              <CellTitle>Alex Carter</CellTitle>
            </CellContent>
            <AmountInput
              size="row"
              aria-label="Amount for Alex Carter"
              aria-invalid={share === ""}
              value={share}
              onValueChange={setShare}
              currency="SGD"
            />
          </Cell>
        </SectionContent>
        <SectionFooter variant={share ? "default" : "error"}>
          {share ? "Looks good" : "Enter an amount"}
        </SectionFooter>
      </Section>
    </>
  );
};

const CURRENCIES = [
  { value: "SGD", label: "Singapore Dollar" },
  { value: "JPY", label: "Japanese Yen" },
  { value: "USD", label: "US Dollar" },
  { value: "EUR", label: "Euro" },
];

export const SelectDemo = () => (
  <Section>
    <SectionContent>
      <Select items={CURRENCIES} defaultValue="SGD">
        <Cell render={<SelectTrigger aria-label="Currency" />}>
          <CellContent>
            <CellTitle>Currency</CellTitle>
          </CellContent>
          <CellAction>
            <SelectValue />
          </CellAction>
        </Cell>
        <SelectContent>
          {CURRENCIES.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Cell>
        <CellContent>
          <CellTitle>The row after a select keeps its separator</CellTitle>
        </CellContent>
      </Cell>
    </SectionContent>
  </Section>
);

const formatDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
}).format;

export const DateDemo = () => {
  const [date, setDate] = useState("2026-12-14");
  const [time, setTime] = useState("21:00");
  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellContent>
            <CellTitle>Date</CellTitle>
          </CellContent>
          <CellAction>
            <DateInput
              aria-label="Date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            >
              {date ? formatDate(new Date(date)) : "None"}
            </DateInput>
          </CellAction>
        </Cell>
        <Cell>
          <CellContent>
            <CellTitle>Time</CellTitle>
          </CellContent>
          <CellAction>
            <DateInput
              type="time"
              aria-label="Time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            >
              {time || "None"}
            </DateInput>
          </CellAction>
        </Cell>
      </SectionContent>
    </Section>
  );
};

const EMOJI = [
  { emoji: "🍜", name: "noodles" },
  { emoji: "🍕", name: "pizza" },
  { emoji: "🚕", name: "taxi" },
  { emoji: "🏨", name: "hotel" },
  { emoji: "🎟️", name: "tickets" },
  { emoji: "🛒", name: "shopping cart" },
  { emoji: "☕", name: "coffee" },
  { emoji: "🏠", name: "house" },
  { emoji: "🐶", name: "dog" },
];

export const EmojiDemo = () => {
  const [emoji, setEmoji] = useState("🍜");
  return (
    <Section>
      <SectionHeader>Picked: {emoji}</SectionHeader>
      <SectionContent>
        <EmojiGrid
          aria-label="Emoji"
          options={EMOJI}
          value={emoji}
          onValueChange={setEmoji}
        />
      </SectionContent>
    </Section>
  );
};

export const NumberPadDemo = () => {
  const [dollars, setDollars] = useState("");
  const [yen, setYen] = useState("4800");
  return (
    <>
      <Section>
        <SectionContent className="mb-3">
          <AmountInput
            aria-label="Amount in dollars"
            inputMode="none"
            value={dollars}
            onValueChange={setDollars}
            currency="SGD"
          />
        </SectionContent>
        <NumberPad value={dollars} onValueChange={setDollars} />
      </Section>
      <Section>
        <SectionContent className="mb-3">
          <AmountInput
            aria-label="Amount in yen"
            inputMode="none"
            value={yen}
            onValueChange={setYen}
            currency="JPY"
            decimals={0}
          />
        </SectionContent>
        <NumberPad
          aria-label="Number pad for yen"
          value={yen}
          onValueChange={setYen}
          decimals={0}
        />
      </Section>
    </>
  );
};
