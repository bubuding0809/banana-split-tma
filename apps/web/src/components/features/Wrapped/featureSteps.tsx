import {
  Aperture,
  Calendar,
  Check,
  Link2,
  Plus,
  Repeat,
  User,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { BarChart } from "@repo/ui/components/bar-chart";
import { buttonVariants } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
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
import AppLogo from "@/components/features/Settings/AppLogo";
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
