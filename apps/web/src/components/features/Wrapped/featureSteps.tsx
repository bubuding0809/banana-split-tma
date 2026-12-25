import {
  Calendar,
  Copy,
  DollarSign,
  Link2,
  Plus,
  Repeat,
  Tag,
  User,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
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
import type { AppRouter } from "@dko/trpc";
import type { inferRouterOutputs } from "@trpc/server";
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
      <CellTitle className="text-success font-medium">{amount}</CellTitle>
    </CellContent>
    <CellChevron />
    {tap && <TapDot />}
  </Cell>
);

const GroupDebt = ({
  title,
  amount,
  tap,
}: {
  title: string;
  amount: string;
  tap?: boolean;
}) => (
  <Cell>
    <CellContent>
      <CellTitle>{title}</CellTitle>
    </CellContent>
    <CellAside className="text-success">+ {amount}</CellAside>
    <CellChevron />
    {tap && <TapDot />}
  </Cell>
);

const Balances = ({ tap }: { tap?: boolean }) => (
  <Screen title="🙂 You">
    <Section>
      <SectionHeader variant="title">🤑 Collectables</SectionHeader>
      <SectionContent>
        <Friend name="Alex" amount="SGD 80.00" tap={tap} />
        <Friend name="Sam" amount="SGD 12.50" />
      </SectionContent>
    </Section>
  </Screen>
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

/**
 * The way to each new feature. The people are made up. Keep the words the same
 * as on the real screens.
 */
export const FEATURE_STEPS: Record<Feature, MockupStep[]> = {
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
  move: [
    {
      caption: "Tap a person in your balances",
      screen: <Balances tap />,
    },
    {
      caption: "Tap the group it is in",
      enter: "sheet",
      screen: (
        <MockupSheet title="Settle debts?">
          <Section>
            <SectionHeader>Breakdown</SectionHeader>
            <SectionContent>
              <GroupDebt title="Bali trip" amount="SGD 60.00" tap />
              <GroupDebt title="Flat 12" amount="SGD 20.00" />
            </SectionContent>
          </Section>
        </MockupSheet>
      ),
    },
    {
      caption: "Pick where it goes",
      enter: "sheet",
      screen: (
        <MockupSheet title="Move debt">
          <Section>
            <SectionHeader>Moving to</SectionHeader>
            <SectionContent>
              <Cell>
                <CellMedia variant="avatar">
                  <Avatar>
                    <AvatarFallback seed="Flat 12">F</AvatarFallback>
                  </Avatar>
                </CellMedia>
                <CellContent>
                  <CellTitle className="font-semibold">Flat 12</CellTitle>
                  <CellCaption>3 members</CellCaption>
                </CellContent>
                <CellChevron />
                <TapDot />
              </Cell>
            </SectionContent>
          </Section>
        </MockupSheet>
      ),
    },
    {
      caption: "Now it is all in one group",
      enter: "swap",
      screen: (
        <>
          <Balances />
          <div className="absolute inset-0">
            <MockupSheet title="Settle debts?">
              <Section>
                <SectionHeader>Breakdown</SectionHeader>
                <SectionContent>
                  <GroupDebt title="Flat 12" amount="SGD 80.00" />
                </SectionContent>
              </Section>
            </MockupSheet>
          </div>
        </>
      ),
    },
  ],
  category: [
    {
      caption: "Tap the name of your group",
      screen: (
        <Screen title="👥 Group">
          <Profile name="Bali trip" note="5 members" tap />
          <div className="mx-4 grid">
            <span className={buttonVariants()}>
              <Plus className="size-[22px]" strokeWidth={2.4} />
              Add expense
            </span>
          </div>
        </Screen>
      ),
    },
    {
      caption: "Tap Categories",
      screen: (
        <Screen title="Bali trip">
          <Section>
            <SectionHeader>Group</SectionHeader>
            <SectionContent>
              <Row icon={<Users />} color="cyan" label="Members" value="5" />
              <Row
                icon={<DollarSign />}
                color="blue"
                label="Currency"
                value="SGD"
              />
              <Row
                icon={<Tag />}
                color="green"
                label="Categories"
                value="Manage"
                tap
              />
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Tap Create custom category",
      screen: (
        <Screen title="Categories">
          <Section>
            <SectionHeader>Custom</SectionHeader>
            <SectionContent>
              <Cell tone="primary">
                <CellMedia>
                  <Plus />
                </CellMedia>
                <CellContent>
                  <CellTitle>Create custom category</CellTitle>
                </CellContent>
                <TapDot />
              </Cell>
            </SectionContent>
          </Section>
        </Screen>
      ),
    },
    {
      caption: "Name it. The emoji follows",
      screen: (
        <Screen title="New category">
          <span className="bg-card animate-mockup-pop mx-auto mb-5 grid size-[88px] place-items-center rounded-[28px] text-[50px]">
            🏄
          </span>
          <Section>
            <SectionHeader>Name</SectionHeader>
            <SectionContent>
              <Cell>
                <CellTitle className="animate-mockup-type">Surfing</CellTitle>
              </Cell>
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
      caption: "Copy the link into Claude",
      screen: (
        <Screen title="Connected apps">
          <Section>
            <SectionHeader>Connect Claude</SectionHeader>
            <SectionContent>
              <Cell tone="primary">
                <CellMedia>
                  <Copy strokeWidth={1.8} />
                </CellMedia>
                <CellContent>
                  <CellTitle>Copy link</CellTitle>
                </CellContent>
                <TapDot />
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
