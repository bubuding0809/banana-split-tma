import { type ReactNode, useState } from "react";
import {
  BellIcon,
  BellOffIcon,
  BellRingIcon,
  BotIcon,
  CalendarIcon,
  CircleXIcon,
  ClockIcon,
  DollarSignIcon,
  ForwardIcon,
  KeyIcon,
  PhoneIcon,
  PlusIcon,
  SparklesIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@repo/ui/components/avatar";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import { GROUP, ME } from "./data";
import {
  CURRENCIES,
  currencyOf,
  CurrencyRow,
  ConfirmDialog,
  LinkRow,
  PersonAvatar,
} from "./settings-parts";
import {
  type Alerts,
  capitalize,
  formatTime,
  isPrivate,
  updateSettings,
  useBusy,
  useSettings,
} from "./settings-store";
import { type Params, useNav } from "./shell";

interface ScreenProps {
  params: Params;
}

export const Hub = ({ params }: ScreenProps) => {
  const { push } = useNav();
  const settings = useSettings();
  const { members, reminder, tokens } = settings;
  const personal = isPrivate(params);
  const go = (id: string) => () => push(id, personal ? { private: true } : {});
  const alertsOn = Object.values(settings.alerts).filter(Boolean).length;
  const shown = members.slice(0, members.length > 4 ? 3 : 4);

  const chatRows = (
    <>
      <LinkRow
        color="blue"
        icon={<DollarSignIcon strokeWidth={2.4} />}
        title="Currency"
        value={personal ? settings.privateCurrency : settings.currency}
        onClick={go("settings-currency")}
      />
      <LinkRow
        color="green"
        icon={<TagIcon />}
        title="Categories"
        value="Manage"
        onClick={go("settings-categories")}
      />
    </>
  );

  return (
    <>
      <PageHeader>
        <PageHeaderMedia>
          {personal ? (
            <PersonAvatar person={ME} size={100} />
          ) : (
            <Avatar size={100}>
              <AvatarFallback seed={GROUP.id}>{GROUP.emoji}</AvatarFallback>
            </Avatar>
          )}
        </PageHeaderMedia>
        <PageHeaderTitle>{personal ? ME.name : GROUP.name}</PageHeaderTitle>
        <PageHeaderDescription className="text-callout">
          {personal ? "Personal chat" : `Group · ${members.length} members`}
        </PageHeaderDescription>
        {!personal && (
          <button
            type="button"
            aria-label="View members"
            className="focus-visible:ring-primary/60 mt-1.5 flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-[3px] active:opacity-50"
            onClick={go("settings-members")}
          >
            <AvatarGroup className="[--avatar-ring:var(--background)]">
              {shown.map((member) => (
                <PersonAvatar key={member.id} person={member} size={30} />
              ))}
              {members.length > shown.length && (
                <AvatarGroupCount>
                  +{members.length - shown.length}
                </AvatarGroupCount>
              )}
            </AvatarGroup>
          </button>
        )}
      </PageHeader>

      {personal ? (
        <Section>
          <SectionHeader>Preferences</SectionHeader>
          <SectionContent>{chatRows}</SectionContent>
        </Section>
      ) : (
        <>
          <Section>
            <SectionHeader>Group</SectionHeader>
            <SectionContent>
              <LinkRow
                color="cyan"
                icon={<UsersIcon />}
                title="Members"
                value={members.length}
                onClick={go("settings-members")}
              />
              {chatRows}
              <LinkRow
                color="indigo"
                icon={<BotIcon />}
                title="AI assistant"
                value={settings.agent ? "On" : "Off"}
                onClick={go("settings-bot")}
              />
            </SectionContent>
          </Section>
          <Section>
            <SectionHeader>Notifications</SectionHeader>
            <SectionContent>
              <LinkRow
                color="orange"
                icon={<BellIcon fill="currentColor" />}
                title="Event alerts"
                value={`${alertsOn} on`}
                onClick={go("settings-notifications")}
              />
              <LinkRow
                color="purple"
                icon={<ClockIcon />}
                title="Recurring reminder"
                value={
                  reminder.enabled
                    ? `${capitalize(reminder.day.slice(0, 3))} ${formatTime(reminder.time)}`
                    : "Off"
                }
                onClick={go("settings-reminders")}
              />
            </SectionContent>
          </Section>
        </>
      )}

      <Section>
        <SectionHeader>{personal ? "Account" : "Personal"}</SectionHeader>
        <SectionContent>
          <LinkRow
            color="gray"
            icon={<UserIcon fill="currentColor" />}
            title="Account"
            value={settings.phone ? "Phone added" : "No phone"}
            onClick={go("settings-account")}
          />
          <LinkRow
            color="red"
            icon={<KeyIcon />}
            title="Developer"
            value={tokens.length > 0 ? `${tokens.length} active` : undefined}
            onClick={go("settings-developer")}
          />
        </SectionContent>
      </Section>
    </>
  );
};

export const Members = () => {
  const { open } = useNav();
  const { members } = useSettings();
  return (
    <Section>
      <SectionHeader>{members.length} members</SectionHeader>
      <SectionContent>
        <Cell
          tone="primary"
          render={<button type="button" />}
          onClick={() => open("add-member")}
        >
          <CellMedia variant="avatar">
            <PlusIcon />
          </CellMedia>
          <CellContent>
            <CellTitle>Add Member</CellTitle>
          </CellContent>
        </Cell>
        {members.map((member) => {
          const you = member.id === ME.id;
          return (
            <Cell key={member.id}>
              <CellMedia variant="avatar">
                <PersonAvatar person={member} />
              </CellMedia>
              <CellContent>
                <CellTitle>{member.name}</CellTitle>
                <CellDescription>
                  @{member.username}
                  {you && " · You"}
                </CellDescription>
              </CellContent>
              <CellAction>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive -my-1 -mr-[11px]"
                  aria-label={you ? "Leave group" : `Remove ${member.name}`}
                  onClick={() =>
                    open("remove-member", {
                      id: member.id,
                      title: you
                        ? "Leave group?"
                        : `Remove ${member.name.split(" ")[0]}?`,
                    })
                  }
                >
                  <CircleXIcon className="size-[23px]" />
                </Button>
              </CellAction>
            </Cell>
          );
        })}
      </SectionContent>
      <SectionFooter>
        Tap &quot;Add Member&quot; to pick people from your Telegram contacts
        via the bot.
      </SectionFooter>
    </Section>
  );
};

export const CurrencyPage = ({ params }: ScreenProps) => {
  const settings = useSettings();
  const personal = isPrivate(params);
  const current = personal ? settings.privateCurrency : settings.currency;
  return (
    <>
      <Section>
        <SectionHeader>Selected</SectionHeader>
        <SectionContent>
          <CurrencyRow currency={currencyOf(current)} selected />
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>All currencies</SectionHeader>
        <SectionContent>
          {CURRENCIES.filter(({ code }) => code !== current).map((currency) => (
            <CurrencyRow
              key={currency.code}
              currency={currency}
              onClick={() =>
                updateSettings(
                  personal
                    ? { privateCurrency: currency.code }
                    : { currency: currency.code }
                )
              }
            />
          ))}
        </SectionContent>
        <SectionFooter>
          Used as the base currency for splits in this chat.
        </SectionFooter>
      </Section>
    </>
  );
};

const SwitchRow = ({
  icon,
  color,
  title,
  checked,
  onCheckedChange,
}: {
  icon: ReactNode;
  color: IconTileColor;
  title: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <Cell render={<label />}>
    <CellMedia>
      <IconTile color={color}>{icon}</IconTile>
    </CellMedia>
    <CellContent>
      <CellTitle>{title}</CellTitle>
    </CellContent>
    <CellAction>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </CellAction>
  </Cell>
);

const ALERTS: { key: keyof Alerts; title: string; icon: ReactNode }[] = [
  { key: "expense", title: "Expense added", icon: <BellRingIcon /> },
  { key: "update", title: "Expense updated", icon: <BellIcon /> },
  { key: "settlement", title: "Settlement recorded", icon: <BellOffIcon /> },
  { key: "transfer", title: "Debt transferred", icon: <ForwardIcon /> },
];

export const Notifications = () => {
  const { alerts } = useSettings();
  return (
    <Section>
      <SectionHeader>Notify the group when…</SectionHeader>
      <SectionContent>
        {ALERTS.map(({ key, title, icon }) => (
          <SwitchRow
            key={key}
            color="orange"
            icon={icon}
            title={title}
            checked={alerts[key]}
            onCheckedChange={(on) =>
              updateSettings({ alerts: { ...alerts, [key]: on } })
            }
          />
        ))}
      </SectionContent>
      <SectionFooter>
        Reminders you send manually are unaffected by these settings.
      </SectionFooter>
    </Section>
  );
};

export const Reminders = () => {
  const { open } = useNav();
  const { reminder } = useSettings();
  return (
    <>
      <Section>
        <SectionHeader>Status</SectionHeader>
        <SectionContent>
          <SwitchRow
            color="purple"
            icon={<ClockIcon />}
            title="Enabled"
            checked={reminder.enabled}
            onCheckedChange={(enabled) =>
              updateSettings({ reminder: { ...reminder, enabled } })
            }
          />
        </SectionContent>
      </Section>
      {reminder.enabled && (
        <Section>
          <SectionHeader>Schedule</SectionHeader>
          <SectionContent>
            <LinkRow
              color="cyan"
              icon={<CalendarIcon />}
              title={`Every ${capitalize(reminder.day)}, at ${formatTime(reminder.time)}`}
              description={reminder.zone.replace(/_/g, " ")}
              value="Edit"
              onClick={() => open("edit-reminder")}
            />
          </SectionContent>
          <SectionFooter>
            Sends a balance summary so the group settles up.
          </SectionFooter>
        </Section>
      )}
    </>
  );
};

export const Bot = () => {
  const { agent } = useSettings();
  return (
    <Section>
      <SectionHeader>AI assistant</SectionHeader>
      <SectionContent>
        <SwitchRow
          color="indigo"
          icon={<SparklesIcon fill="currentColor" />}
          title="AI assistant"
          checked={agent}
          onCheckedChange={(on) => updateSettings({ agent: on })}
        />
      </SectionContent>
      <SectionFooter>
        Experimental. When on, the bot answers @mentions, replies, /ask and /do
        in this group. When off, it stays silent.
      </SectionFooter>
    </Section>
  );
};

const PhoneTile = () => (
  <CellMedia>
    <IconTile color="green">
      <PhoneIcon fill="currentColor" strokeWidth={0} />
    </IconTile>
  </CellMedia>
);

export const Account = () => {
  const { phone, baseCurrency } = useSettings();
  const snackbar = useSnackbar();
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, run] = useBusy();
  const base = currencyOf(baseCurrency);

  const removePhone = () =>
    run(() => {
      updateSettings({ phone: null });
      snackbar.show({ title: "Phone number removed" });
    });

  return (
    <>
      <PageHeader>
        <PageHeaderMedia>
          <PersonAvatar person={ME} size={100} />
        </PageHeaderMedia>
        <PageHeaderTitle>{ME.name}</PageHeaderTitle>
        <PageHeaderDescription>@{ME.username}</PageHeaderDescription>
      </PageHeader>
      <Section>
        <SectionHeader>Contact</SectionHeader>
        <SectionContent>
          {phone ? (
            <>
              <Cell>
                <PhoneTile />
                <CellContent>
                  <CellTitle>Phone</CellTitle>
                </CellContent>
                <CellAction>{phone}</CellAction>
              </Cell>
              <Cell
                tone="destructive"
                render={<button type="button" disabled={busy} />}
                onClick={removePhone}
              >
                <CellMedia>
                  <CircleXIcon strokeWidth={1.8} />
                </CellMedia>
                <CellContent>
                  <CellTitle>
                    {busy ? "Removing…" : "Remove phone number"}
                  </CellTitle>
                </CellContent>
              </Cell>
            </>
          ) : (
            <Cell
              render={<button type="button" />}
              onClick={() => setAsking(true)}
            >
              <PhoneTile />
              <CellContent>
                <CellTitle>Phone</CellTitle>
              </CellContent>
              <CellAction>Add</CellAction>
              <CellChevron />
            </Cell>
          )}
        </SectionContent>
        <SectionFooter>
          Used to generate a PayNow QR when someone settles up with you.
        </SectionFooter>
      </Section>
      <Section>
        <SectionHeader>Base currency</SectionHeader>
        <SectionContent>
          <LinkRow
            title={base.code}
            description={`${base.symbol} · ${base.name}`}
            onClick={() => setPicking(true)}
          />
        </SectionContent>
        <SectionFooter>
          Used to net cross-group balances on the Balances tab.
        </SectionFooter>
      </Section>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Share your phone number?"
        description="Banana Split will get the phone number on your Telegram account."
        action="Share"
        onConfirm={() => {
          updateSettings({ phone: "+00 0000 0000" });
          snackbar.show({ title: "Phone number added" });
        }}
      />
      <Drawer open={picking} onOpenChange={setPicking}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Select currency</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Section className="mb-0">
              <SectionContent>
                {CURRENCIES.map((currency) => (
                  <CurrencyRow
                    key={currency.code}
                    currency={currency}
                    selected={currency.code === baseCurrency}
                    onClick={() => {
                      updateSettings({ baseCurrency: currency.code });
                      setPicking(false);
                    }}
                  />
                ))}
              </SectionContent>
            </Section>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
};
