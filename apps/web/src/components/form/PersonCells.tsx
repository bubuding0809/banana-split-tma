import { hapticFeedback } from "@telegram-apps/sdk-react";
import { type ReactNode, useId } from "react";
import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import MemberAvatar from "@/components/ui/MemberAvatar";
import type { BananaName } from "@repo/wrapped/Banana";
import BananaHeader from "./BananaHeader";

export interface Person {
  id: number | bigint;
  firstName: string;
  lastName?: string | null;
  username?: string | null;
}

export const fullNameOf = ({ firstName, lastName }: Person) =>
  [firstName, lastName].filter(Boolean).join(" ");

/** Their @username, or their name when they have none. */
export const handleOf = (person: Person) =>
  person.username ? `@${person.username}` : fullNameOf(person);

export const PersonContent = ({
  person,
  children,
}: {
  person: Person;
  children: ReactNode;
}) => (
  <CellContent>
    <CellTitle>{handleOf(person)}</CellTitle>
    <CellDescription className="tabular-nums">{children}</CellDescription>
  </CellContent>
);

/** Goes in a `PersonRadioSection`. */
export const PersonRadioCell = ({
  person,
  isYou = false,
}: {
  person: Person;
  isYou?: boolean;
}) => (
  <Cell render={<label />}>
    <CellMedia variant="avatar">
      <MemberAvatar userId={Number(person.id)} />
    </CellMedia>
    <PersonContent person={person}>
      {isYou ? "You" : person.username ? fullNameOf(person) : "No username"}
    </PersonContent>
    <CellAction>
      <RadioGroupItem value={String(person.id)} />
    </CellAction>
  </Cell>
);

export const PersonRadioSection = ({
  title,
  banana,
  value,
  onValueChange,
  children,
}: {
  title: string;
  /** Asks the title. */
  banana?: BananaName;
  /** A member id. */
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) => {
  const titleId = useId();
  return (
    <Section>
      {banana ? (
        <BananaHeader id={titleId} banana={banana}>
          {title}
        </BananaHeader>
      ) : (
        <SectionHeader id={titleId}>{title}</SectionHeader>
      )}
      <SectionContent>
        <RadioGroup
          aria-labelledby={titleId}
          value={value}
          onValueChange={(next) => {
            hapticFeedback.selectionChanged.ifAvailable();
            onValueChange(String(next));
          }}
        >
          {children}
        </RadioGroup>
      </SectionContent>
    </Section>
  );
};
