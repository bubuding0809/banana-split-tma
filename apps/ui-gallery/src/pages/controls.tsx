import { useState } from "react";
import {
  ChevronDown,
  DollarSignIcon,
  EqualIcon,
  PieChartIcon,
  PlusIcon,
  ShareIcon,
} from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";
import {
  OptionCard,
  OptionCardDescription,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Slider } from "@repo/ui/components/slider";
import { Stepper } from "@repo/ui/components/stepper";
import { Switch } from "@repo/ui/components/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";

export const ButtonDemo = () => {
  const [taps, setTaps] = useState(0);
  return (
    <Section>
      <SectionContent className="grid gap-3 p-4">
        <Button onClick={() => setTaps(taps + 1)}>
          <PlusIcon className="size-5" />
          Default
        </Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="destructive-secondary">Destructive secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button disabled onClick={() => setTaps(taps + 1)}>
          Disabled
        </Button>
        <Button loading onClick={() => setTaps(taps + 1)}>
          Saving
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="glass" size="icon" aria-label="Share">
            <ShareIcon className="size-[21px]" />
          </Button>
          <Button variant="glass" size="toolbar">
            Edit
          </Button>
          <Button size="sm">Small</Button>
          <a
            href="#/button"
            className={buttonVariants({ size: "sm", variant: "secondary" })}
          >
            Link
          </a>
        </div>
      </SectionContent>
      <SectionFooter>Tapped {taps} times</SectionFooter>
    </Section>
  );
};

export const SwitchDemo = () => (
  <Section>
    <SectionContent>
      <Cell render={<label />}>
        <CellContent>
          <CellTitle>Notify group</CellTitle>
        </CellContent>
        <CellAction>
          <Switch defaultChecked />
        </CellAction>
      </Cell>
      <Cell render={<label />}>
        <CellContent>
          <CellTitle>Simplify debts</CellTitle>
          <CellDescription>Fewer payments, same result</CellDescription>
        </CellContent>
        <CellAction>
          <Switch />
        </CellAction>
      </Cell>
      <Cell render={<label />}>
        <CellContent>
          <CellTitle>Disabled</CellTitle>
        </CellContent>
        <CellAction>
          <Switch disabled />
        </CellAction>
      </Cell>
    </SectionContent>
  </Section>
);

export const CheckboxDemo = () => {
  const [picked, setPicked] = useState(["Alex Carter"]);
  return (
    <Section>
      <SectionHeader>Split between</SectionHeader>
      <SectionContent>
        {["Alex Carter", "Sam Wilson", "Jamie Lee"].map((name) => (
          <Cell key={name} render={<label />}>
            <CellContent>
              <CellTitle>{name}</CellTitle>
            </CellContent>
            <CellAction>
              <Checkbox
                checked={picked.includes(name)}
                onCheckedChange={(checked) =>
                  setPicked(
                    checked
                      ? [...picked, name]
                      : picked.filter((item) => item !== name)
                  )
                }
              />
            </CellAction>
          </Cell>
        ))}
      </SectionContent>
      <SectionFooter>{picked.length} selected</SectionFooter>
    </Section>
  );
};

export const RadioDemo = () => (
  <Section>
    <SectionHeader id="split-type">Split type</SectionHeader>
    <SectionContent>
      <RadioGroup defaultValue="equal" aria-labelledby="split-type">
        {[
          ["equal", "Equally"],
          ["exact", "Exact amounts"],
          ["shares", "By shares"],
        ].map(([value, label]) => (
          <Cell key={value} render={<label />}>
            <CellContent>
              <CellTitle>{label}</CellTitle>
            </CellContent>
            <CellAction>
              <RadioGroupItem value={value} />
            </CellAction>
          </Cell>
        ))}
      </RadioGroup>
    </SectionContent>
  </Section>
);

export const TabsDemo = () => (
  <Tabs defaultValue="balances">
    <TabsList className="mx-8 mb-4" aria-label="Group">
      <TabsTrigger value="balances">Balances</TabsTrigger>
      <TabsTrigger value="transactions">Transactions</TabsTrigger>
      <TabsTrigger value="stats">Stats</TabsTrigger>
    </TabsList>
    {["balances", "transactions", "stats"].map((value) => (
      <TabsContent key={value} value={value}>
        <Section>
          <SectionContent>
            <Cell>
              <CellContent>
                <CellTitle>Panel: {value}</CellTitle>
              </CellContent>
            </Cell>
          </SectionContent>
        </Section>
      </TabsContent>
    ))}
    <Section>
      <SectionContent className="p-3">
        <Tabs defaultValue="food">
          <TabsList variant="muted" aria-label="On a card">
            <TabsTrigger value="food">Food</TabsTrigger>
            <TabsTrigger value="travel">Travel</TabsTrigger>
          </TabsList>
        </Tabs>
      </SectionContent>
    </Section>
  </Tabs>
);

export const ChipDemo = () => {
  const [value, setValue] = useState(["🍜 Food"]);
  return (
    <Section>
      <SectionContent className="p-4">
        <ChipGroup
          multiple
          value={value}
          onValueChange={setValue}
          aria-label="Categories"
        >
          {["🍜 Food", "🚕 Transport", "🏨 Stay", "🎟️ Fun", "🛒 Groceries"].map(
            (chip) => (
              <Chip key={chip} value={chip}>
                {chip}
              </Chip>
            )
          )}
        </ChipGroup>
      </SectionContent>
      <SectionFooter>{value.length} on</SectionFooter>
      <SectionContent className="mt-6 px-4 py-2">
        <ChipGroup scroll aria-label="One line">
          {["January", "February", "March", "April", "May"].map((month) => (
            <Chip key={month} value={month}>
              {month}
            </Chip>
          ))}
        </ChipGroup>
      </SectionContent>
      <ChipGroup className="mt-6 px-4" aria-label="On the page">
        <Chip variant="card" value="mine">
          Mine
        </Chip>
        <ChipButton variant="card">
          Category
          <ChevronDown aria-hidden />
        </ChipButton>
      </ChipGroup>
    </Section>
  );
};

export const StepperDemo = () => (
  <Section>
    <SectionContent>
      <Cell>
        <CellContent>
          <CellTitle>Shares</CellTitle>
        </CellContent>
        <CellAction>
          <Stepper aria-label="Shares" defaultValue={2} min={0} max={4} />
        </CellAction>
      </Cell>
    </SectionContent>
  </Section>
);

export const SliderDemo = () => {
  const [value, setValue] = useState(60);
  return (
    <Section>
      <SectionHeader>Your share: {value}%</SectionHeader>
      <SectionContent className="p-4">
        <Slider
          aria-label="Your share"
          value={value}
          onValueChange={setValue}
        />
      </SectionContent>
    </Section>
  );
};

const MODES = [
  { value: "equal", title: "Equal", text: "Split equally", Icon: EqualIcon },
  { value: "shares", title: "Shares", text: "By shares", Icon: PieChartIcon },
  { value: "exact", title: "Exact", text: "To the cent", Icon: DollarSignIcon },
];

export const OptionDemo = () => (
  <Section>
    <SectionHeader id="split-by">Split by</SectionHeader>
    <OptionCardGroup defaultValue="equal" aria-labelledby="split-by">
      {MODES.map(({ value, title, text, Icon }) => (
        <OptionCard key={value} value={value}>
          <Icon aria-hidden />
          <OptionCardTitle>{title}</OptionCardTitle>
          <OptionCardDescription>{text}</OptionCardDescription>
        </OptionCard>
      ))}
    </OptionCardGroup>
  </Section>
);
