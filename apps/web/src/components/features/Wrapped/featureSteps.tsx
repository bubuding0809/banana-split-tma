import {
  Aperture,
  Calendar,
  Check,
  Link2,
  Plus,
  Repeat,
  Sparkles,
  User,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { BarChart } from "@repo/ui/components/bar-chart";
import { buttonVariants } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Tile, TileGrid, TileMedia, TileTitle } from "@repo/ui/components/tile";
import type { AppRouter } from "@dko/trpc";
import type { NewFeature } from "@repo/wrapped";
import type { inferRouterOutputs } from "@trpc/server";
import AppLogo from "@/components/features/Settings/AppLogo";
import { cn } from "@/utils/cn";
import { type MockupStep, MockupSheet, TapDot } from "./FeatureMockup";

export type Feature =
  inferRouterOutputs<AppRouter>["wrapped"]["getNews"]["ideas"][number];

const Screen = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <>
    <p className="text-callout py-3 text-center font-semibold">{title}</p>
    {children}
  </>
);

/** The top of a group page or of the personal page. */
const Profile = ({
  name,
  note,
  tap,
}: {
  name: string;
  note: string;
  tap?: boolean;
}) => (
  <Section className="mb-4">
    <SectionContent>
      <Cell>
        <CellMedia variant="avatar-lg">
          <Avatar size={52}>
            <AvatarFallback seed={name}>
              {name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </CellMedia>
        <CellContent>
          <CellTitle className="font-semibold">{name}</CellTitle>
          <CellCaption>{note}</CellCaption>
        </CellContent>
        <CellChevron />
        {tap && <TapDot />}
      </Cell>
    </SectionContent>
  </Section>
);

const Row = ({
  icon,
  color,
  label,
  value,
  tap,
}: {
  icon?: ReactNode;
  color?: IconTileColor;
  label: string;
  value?: string;
  tap?: boolean;
}) => (
  <Cell>
    {icon && (
      <CellMedia>
        <IconTile color={color}>{icon}</IconTile>
      </CellMedia>
    )}
    <CellContent>
      <CellTitle>{label}</CellTitle>
    </CellContent>
    {value && <CellAction>{value}</CellAction>}
    <CellChevron />
    {tap && <TapDot />}
  </Cell>
);

const ExpenseForm = ({ repeat, tap }: { repeat: string; tap?: boolean }) => (
  <Screen title="+ Add expense">
    <Section>
      <SectionHeader>Details</SectionHeader>
      <SectionContent>
        <Cell>
          <CellTitle>Rent</CellTitle>
        </Cell>
        <Row
          icon={<Calendar />}
          color="red"
          label="Transaction Date"
          value="1 Jan"
        />
        <Row
          icon={<Repeat />}
          color="green"
          label="Repeat"
          value={repeat}
          tap={tap}
        />
      </SectionContent>
    </Section>
  </Screen>
);

/** What is under the profile on the personal page. */
const MyPage = ({
  tab,
  tap,
  children,
}: {
  tab: "People" | "Personal";
  tap?: boolean;
  children: ReactNode;
}) => (
  <Screen title="🙂 You">
    <Profile name="You" note="Personal Space" />
    <div className="bg-muted text-callout mx-4 mb-4 grid grid-cols-2 rounded-full p-1 text-center font-semibold">
      {["People", "Personal"].map((label) => (
        <span
          key={label}
          className={cn(
            "relative rounded-full py-1.5",
            label === tab && "bg-card"
          )}
        >
          {label}
          {tap && label === "Personal" && <TapDot />}
        </span>
      ))}
    </div>
    {children}
  </Screen>
);

const Friend = ({
  name,
  amount,
  tap,
}: {
  name: string;
  amount: string;
  tap?: boolean;
}) => (
  <Cell>
    <CellMedia variant="avatar">
      <Avatar>
        <AvatarFallback seed={name}>{name.charAt(0)}</AvatarFallback>
      </Avatar>
    </CellMedia>
    <CellContent>
      <CellLabel className="text-muted-foreground">{name} owes you</CellLabel>
      <CellTitle className="text-success">{amount}</CellTitle>
    </CellContent>
    <CellChevron />
    {tap && <TapDot />}
  </Cell>
);

/** One friend, and the groups their total comes from. */
const FriendSheet = ({
  tap,
  children,
}: {
  tap?: boolean;
  children?: ReactNode;
}) => (
  <MockupSheet title="Settle debts?">
    <Section>
      <SectionContent>
        <Cell>
          <CellContent>
            <CellLabel className="text-muted-foreground">Alex owes</CellLabel>
            <CellTitle>You</CellTitle>
          </CellContent>
          <CellAside>
            <span className="text-success font-semibold">$42</span>
            <span className="text-caption text-muted-foreground">Total</span>
          </CellAside>
        </Cell>
      </SectionContent>
    </Section>
    <Section>
      <SectionHeader>Breakdown</SectionHeader>
      <SectionContent>
        <Row label="Bali trip" value="+ $30" tap={tap} />
        <Row label="Flat 12" value="+ $12" />
      </SectionContent>
    </Section>
    {children}
  </MockupSheet>
);

const SortedExpense = ({
  emoji,
  title,
  tap,
}: {
  emoji: string;
  title: string;
  tap?: boolean;
}) => (
  <Screen title="+ Add expense">
    <Section>
      <SectionHeader>Details</SectionHeader>
      <SectionContent>
        <Cell>
          <CellTitle>Snacks for the flat</CellTitle>
        </Cell>
      </SectionContent>
    </Section>
    <Section>
      <SectionHeader>Category</SectionHeader>
      <SectionContent>
        <Cell>
          <CellMedia variant="emoji">{emoji}</CellMedia>
          <CellContent>
            <CellTitle>{title}</CellTitle>
          </CellContent>
          {tap && (
            <CellAction>
              <Badge variant="purple" size="label">
                <Sparkles className="size-[13px]" />
                Auto
              </Badge>
            </CellAction>
          )}
          {tap && <TapDot />}
        </Cell>
      </SectionContent>
    </Section>
  </Screen>
);

/**
 * The way to each new feature. The people are made up. Keep the words the same
 * as on the real screens.
 */
export const FEATURE_STEPS: Record<NewFeature, MockupStep[]> = {
  "my-page": [
    {
      caption: "On your own page, tap Personal",
      screen: (
        <MyPage tab="People" tap>
          <Section>
            <SectionHeader>🤑 Collectables</SectionHeader>
            <SectionContent>
              <Friend name="Alex" amount="$12" />
            </SectionContent>
          </Section>
        </MyPage>
      ),
    },
    {
      caption: "Everything here is just you",
      enter: "swap",
      screen: (
        <MyPage tab="Personal">
          <Section>
            <SectionContent>
              {[
                ["Haircut", "$28"],
                ["Kopi and toast", "$5"],
                ["Grab home", "$14"],
              ].map(([what, amount]) => (
                <Cell key={what}>
                  <CellContent>
                    <CellTitle>{what}</CellTitle>
                    <CellCaption>just you</CellCaption>
                  </CellContent>
                  <CellAction>{amount}</CellAction>
                </Cell>
              ))}
            </SectionContent>
          </Section>
        </MyPage>
      ),
    },
  ],
  categories: [
    {
      caption: "Type what it was. Banana picks",
      screen: <SortedExpense emoji="🍜" title="Food" tap />,
    },
    {
      caption: "Tap it to pick another",
      enter: "sheet",
      screen: (
        <MockupSheet title="Pick a category">
          <TileGrid className="px-4 pb-6 pt-0">
            {[
              ["🍜", "Food"],
              ["🚕", "Transport"],
              ["🏝️", "Travel"],
              ["🛍️", "Shopping"],
              ["🛒", "Groceries"],
              ["🏠", "Home"],
            ].map(([emoji, title]) => (
              <Tile key={title} className="bg-card relative">
                <TileMedia>{emoji}</TileMedia>
                <TileTitle>{title}</TileTitle>
                {title === "Groceries" && <TapDot />}
              </Tile>
            ))}
          </TileGrid>
        </MockupSheet>
      ),
    },
    {
      caption: "Done",
      enter: "swap",
      screen: <SortedExpense emoji="🛒" title="Groceries" />,
    },
  ],
  friends: [
    {
      caption: "On your own page, tap a friend",
      screen: (
        <MyPage tab="People">
          <Section>
            <SectionHeader>🤑 Collectables</SectionHeader>
            <SectionContent>
              <Friend name="Alex" amount="$42" tap />
              <Friend name="Sam" amount="$9" />
            </SectionContent>
          </Section>
        </MyPage>
      ),
    },
    {
      caption: "Settle every group in one go",
      enter: "sheet",
      screen: (
        <FriendSheet>
          <div className="mx-4 mb-6 grid">
            <span className={buttonVariants()}>Settle All ✅</span>
          </div>
        </FriendSheet>
      ),
    },
  ],
  "move-debt": [
    {
      caption: "On your own page, tap a friend",
      screen: (
        <MyPage tab="People">
          <Section>
            <SectionHeader>🤑 Collectables</SectionHeader>
            <SectionContent>
              <Friend name="Alex" amount="$42" tap />
            </SectionContent>
          </Section>
        </MyPage>
      ),
    },
    {
      caption: "Tap the group it is in",
      enter: "sheet",
      screen: <FriendSheet tap />,
    },
    {
      caption: "Pick where it goes",
      enter: "sheet",
      screen: (
        <MockupSheet title="Move debt">
          <Section>
            <SectionHeader>Moving from</SectionHeader>
            <SectionContent>
              <Cell>
                <CellContent>
                  <CellTitle className="text-success">$30</CellTitle>
                  <CellCaption>in Bali trip</CellCaption>
                </CellContent>
              </Cell>
            </SectionContent>
          </Section>
          <Section>
            <SectionHeader>Moving to</SectionHeader>
            <SectionContent>
              <Row label="Flat 12" tap />
            </SectionContent>
          </Section>
        </MockupSheet>
      ),
    },
  ],
  recurring: [
    {
      caption: "Tap Add expense in a group",
      screen: (
        <Screen title="👥 Group">
          <Profile name="Flat 12" note="3 members" />
          <div className="mx-4 grid">
            <span className={buttonVariants()}>
              <Plus className="size-[22px]" strokeWidth={2.4} />
              Add expense
              <TapDot />
            </span>
          </div>
        </Screen>
      ),
    },
    {
      caption: "Tap Repeat",
      screen: <ExpenseForm repeat="Never" tap />,
    },
    {
      caption: "Pick how often",
      enter: "sheet",
      screen: (
        <MockupSheet title="Repeat">
          <Section>
            <SectionContent>
              {["Daily", "Weekly", "Monthly"].map((label) => (
                <Cell key={label}>
                  <CellTitle>{label}</CellTitle>
                  {label === "Monthly" && <TapDot />}
                </Cell>
              ))}
            </SectionContent>
          </Section>
        </MockupSheet>
      ),
    },
    {
      caption: "Save it. Banana does the rest",
      enter: "swap",
      screen: <ExpenseForm repeat="Monthly" />,
    },
  ],
  spending: [
    {
      caption: "Tap Snapshots in a group",
      screen: (
        <Screen title="👥 Group">
          <Profile name="Bali trip" note="5 members" />
          <Section>
            <SectionContent>
              <Row
                icon={<Aperture />}
                color="red"
                label="Snapshots"
                value="0"
                tap
              />
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Tap Add snapshot",
      screen: (
        <Screen title="📸 Snapshots">
          <Section>
            <SectionContent>
              <Cell tone="primary">
                <CellMedia>
                  <Plus />
                </CellMedia>
                <CellContent>
                  <CellTitle>Add snapshot</CellTitle>
                </CellContent>
                <TapDot />
              </Cell>
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Pick the expenses",
      screen: (
        <Screen title="📸 Create snapshot">
          <Section>
            <SectionHeader>
              Include expenses <span>3 selected</span>
            </SectionHeader>
            <SectionContent>
              {["🏝️ Villa", "🍜 Dinner", "🛵 Scooters"].map((label) => (
                <Cell key={label}>
                  <CellContent>
                    <CellTitle>{label}</CellTitle>
                  </CellContent>
                  <Check className="text-primary size-5" />
                </Cell>
              ))}
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "See where it went",
      screen: (
        <Screen title="Bali trip">
          <Section>
            <SectionHeader>By category · your share</SectionHeader>
            <SectionContent>
              <BarChart
                aria-label="Your share by category"
                data={[
                  { key: "stay", label: "🏝️ Travel", value: 300 },
                  { key: "food", label: "🍜 Food", value: 180 },
                  { key: "ride", label: "🛵 Transport", value: 60 },
                ]}
                formatValue={(value) => `$${value}`}
              />
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
  ],
  claude: [
    {
      caption: "Tap your own name",
      screen: (
        <Screen title="🙂 You">
          <Profile name="You" note="Personal Space" tap />
        </Screen>
      ),
    },
    {
      caption: "Tap Connected apps",
      screen: (
        <Screen title="You">
          <Section>
            <SectionHeader>Account</SectionHeader>
            <SectionContent>
              <Row icon={<User />} color="gray" label="Account" />
              <Row
                icon={<Link2 />}
                color="orange"
                label="Connected apps"
                value="None"
                tap
              />
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Tap Connect",
      screen: (
        <Screen title="Connected apps">
          <Section>
            <SectionContent>
              <Cell>
                <CellMedia variant="avatar">
                  <AppLogo name="Claude" />
                </CellMedia>
                <CellTitle className="flex-1 font-semibold">Claude</CellTitle>
                <span className={buttonVariants({ size: "sm" })}>
                  Connect
                  <TapDot />
                </span>
              </Cell>
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Then just ask",
      screen: (
        <Screen title="Claude">
          <div className="text-body mx-4 grid gap-3">
            <p className="bg-primary text-primary-foreground ml-auto max-w-[85%] rounded-2xl px-4 py-2.5">
              Log $24 for supper, split with Alex
            </p>
            <p className="bg-card animate-mockup-pop mr-auto max-w-[85%] rounded-2xl px-4 py-2.5">
              Done. Alex owes you $12.
            </p>
          </div>
        </Screen>
      ),
    },
  ],
};

interface FeatureInfo {
  title: string;
  about: string;
  steps: MockupStep[];
}

export const FEATURES: Record<NewFeature, FeatureInfo> = {
  "my-page": {
    title: "Track your own spending",
    about: "For what you don't split. Only you can see it.",
    steps: FEATURE_STEPS["my-page"],
  },
  categories: {
    title: "Expenses that sort themselves",
    about: "Banana reads what it was and picks a category.",
    steps: FEATURE_STEPS.categories,
  },
  recurring: {
    title: "Log rent once, not monthly",
    about: "Any bill that comes back. Banana logs it on the day.",
    steps: FEATURE_STEPS.recurring,
  },
  spending: {
    title: "See where trip money went",
    about: "Pick the expenses and get a chart of your share.",
    steps: FEATURE_STEPS.spending,
  },
  friends: {
    title: "One total for each friend",
    about: "What you owe each other, over all your groups.",
    steps: FEATURE_STEPS.friends,
  },
  "move-debt": {
    title: "Move a debt",
    about: "Owe each other in two groups? Put it all in one.",
    steps: FEATURE_STEPS["move-debt"],
  },
  // For who already has it. Others get the drawer that connects it.
  claude: {
    title: "Log by chatting with Claude",
    about: "Tell Claude what you spent, and it's in Banana.",
    steps: FEATURE_STEPS.claude.slice(-1),
  },
};
