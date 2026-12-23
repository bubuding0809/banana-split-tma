import {
  BookmarkIcon,
  EyeIcon,
  FolderIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  RepeatIcon,
  Trash2Icon,
  UserPlusIcon,
} from "lucide-react";
import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/accordion";
import {
  Avatar,
  AvatarBadge,
  AvatarFrame,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellControl,
  CellDescription,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Tile,
  TileAction,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import { SwipeAction, SwipeActions } from "@repo/ui/components/swipe-actions";

const PEOPLE = [
  { id: "alex", name: "Alex Carter" },
  { id: "sam", name: "Sam Wilson" },
  { id: "jamie", name: "Jamie Lee" },
];

const PersonAvatar = ({
  id,
  name,
  size,
}: (typeof PEOPLE)[number] & { size?: number }) => (
  <Avatar size={size}>
    <AvatarFallback seed={id}>{name[0]}</AvatarFallback>
  </Avatar>
);

export const CellDemo = () => (
  <>
    <Section>
      <SectionContent>
        <Cell tone="primary" render={<button type="button" />}>
          <CellMedia>
            <UserPlusIcon strokeWidth={1.6} />
          </CellMedia>
          <CellContent>
            <CellTitle>Add members</CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
    <Section data-testid="icon-rows">
      <SectionHeader>Icon rows</SectionHeader>
      <SectionContent>
        <Cell render={<button type="button" />}>
          <CellMedia>
            <IconTile color="blue">
              <BookmarkIcon fill="currentColor" />
            </IconTile>
          </CellMedia>
          <CellContent>
            <CellTitle>Saved Messages</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
        <Cell render={<button type="button" />}>
          <CellMedia>
            <IconTile color="green">
              <PhoneIcon fill="currentColor" />
            </IconTile>
          </CellMedia>
          <CellContent>
            <CellTitle>Recent Calls</CellTitle>
          </CellContent>
          <CellAction>12</CellAction>
          <CellChevron />
        </Cell>
        <Cell render={<button type="button" disabled />}>
          <CellMedia>
            <IconTile color="cyan">
              <FolderIcon />
            </IconTile>
          </CellMedia>
          <CellContent>
            <CellTitle>
              A disabled row whose title is far too long to fit
            </CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
      </SectionContent>
      <SectionFooter>
        Rows are 52px. Separators are one device pixel.
      </SectionFooter>
    </Section>
    <Section data-testid="avatar-rows">
      <SectionHeader>Avatar rows</SectionHeader>
      <SectionContent>
        {PEOPLE.map((person) => (
          <Cell key={person.id} render={<button type="button" />}>
            <CellMedia variant="avatar">
              <PersonAvatar {...person} />
            </CellMedia>
            <CellContent>
              <CellTitle className="font-semibold">{person.name}</CellTitle>
              <CellDescription className="text-foreground">
                🍜 Ramen dinner
              </CellDescription>
              <CellCaption>14 Dec 8:12 PM</CellCaption>
            </CellContent>
            <CellAction className="text-destructive">−$24.50</CellAction>
          </Cell>
        ))}
      </SectionContent>
    </Section>
    <Section data-testid="label-rows">
      <SectionHeader>
        <span>Label rows</span>
        <span>2 of 4</span>
      </SectionHeader>
      <SectionContent>
        <Cell className="py-3.5">
          <CellContent>
            <CellLabel>username</CellLabel>
            <CellTitle className="text-primary">@example</CellTitle>
          </CellContent>
        </Cell>
        <Cell className="py-3.5">
          <CellContent>
            <CellLabel>birthday</CellLabel>
            <CellTitle>1 Jan 2000</CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
    <Section data-testid="pick-rows">
      <SectionHeader>Selectable rows</SectionHeader>
      <SectionContent>
        {PEOPLE.map(({ id, name }, index) => (
          <Cell key={id} selected={index === 1} render={<label />}>
            <CellControl>
              <Checkbox defaultChecked={index === 1} />
            </CellControl>
            <CellMedia variant="avatar">
              <EmojiTile>🍜</EmojiTile>
            </CellMedia>
            <CellContent>
              <CellTitle>{name}</CellTitle>
              <CellCaption>14 Dec</CellCaption>
            </CellContent>
          </Cell>
        ))}
        <Cell>
          <CellMedia variant="emoji">🇸🇬</CellMedia>
          <CellContent>
            <CellTitle wrap>
              A bare flag, and a title that is long enough to wrap
            </CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
    <Section>
      <SectionContent>
        <Cell tone="destructive" render={<button type="button" />}>
          <CellContent>
            <CellTitle>Leave group</CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
  </>
);

const PHOTO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%2334c759'/%3E%3Ccircle cx='20' cy='20' r='9' fill='white'/%3E%3C/svg%3E";

export const AvatarDemo = () => (
  <Section>
    <SectionContent>
      <div className="flex flex-wrap items-center gap-4 p-4">
        <Avatar size={96}>
          <AvatarImage src={PHOTO} alt="A sample photo" />
          <AvatarFallback seed="photo">P</AvatarFallback>
        </Avatar>
        <Avatar size={64} data-testid="broken">
          <AvatarImage src="data:image/png;base64,broken" alt="" />
          <AvatarFallback seed="alex">A</AvatarFallback>
        </Avatar>
        {PEOPLE.map((person, index) => (
          <AvatarFrame key={person.id}>
            <PersonAvatar {...person} />
            <AvatarBadge>{index + 1}</AvatarBadge>
          </AvatarFrame>
        ))}
      </div>
      <Cell>
        <CellContent>
          <CellTitle>Members</CellTitle>
        </CellContent>
        <CellAction>
          <AvatarGroup>
            {PEOPLE.map((person) => (
              <PersonAvatar key={person.id} {...person} size={30} />
            ))}
            <AvatarGroupCount>+3</AvatarGroupCount>
          </AvatarGroup>
        </CellAction>
      </Cell>
    </SectionContent>
  </Section>
);

const TILE_COLORS: IconTileColor[] = [
  "red",
  "orange",
  "green",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
  "gray",
];

export const IconTileDemo = () => (
  <Section>
    <SectionContent>
      {TILE_COLORS.map((color) => (
        <Cell key={color}>
          <CellMedia>
            <IconTile color={color}>
              <BookmarkIcon fill="currentColor" />
            </IconTile>
          </CellMedia>
          <CellContent>
            <CellTitle>{color}</CellTitle>
          </CellContent>
        </Cell>
      ))}
    </SectionContent>
  </Section>
);

export const AccordionDemo = () => (
  <Section>
    <SectionContent>
      <Accordion>
        <AccordionItem value="rent">
          <AccordionTrigger>
            <CellMedia>
              <IconTile color="green">
                <RepeatIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Recurring rent</CellTitle>
            </CellContent>
          </AccordionTrigger>
          <AccordionContent className="pl-[61px]">
            Every month on the 1st, split between 4 people.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="folders">
          <AccordionTrigger>
            <CellMedia>
              <IconTile color="cyan">
                <FolderIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Folders</CellTitle>
            </CellContent>
          </AccordionTrigger>
          <AccordionContent className="pl-[61px]">
            Folders keep long chat lists short.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </SectionContent>
  </Section>
);

export const SwipeDemo = () => {
  const [people, setPeople] = useState(PEOPLE);
  const [edits, setEdits] = useState(0);
  return (
    <Section>
      <SectionHeader>Swipe a row left</SectionHeader>
      <SectionContent>
        {people.map((person) => (
          <SwipeActions
            key={person.id}
            actions={
              <>
                <SwipeAction
                  color="orange"
                  icon={<PencilIcon />}
                  onClick={() => setEdits(edits + 1)}
                >
                  Edit
                </SwipeAction>
                <SwipeAction
                  color="destructive"
                  icon={<Trash2Icon />}
                  onClick={() =>
                    setPeople(people.filter(({ id }) => id !== person.id))
                  }
                >
                  Delete
                </SwipeAction>
              </>
            }
          >
            <Cell>
              <CellMedia variant="avatar">
                <PersonAvatar {...person} />
              </CellMedia>
              <CellContent>
                <CellTitle>{person.name}</CellTitle>
                <CellDescription>Swipe or tab to the buttons</CellDescription>
              </CellContent>
            </Cell>
          </SwipeActions>
        ))}
      </SectionContent>
      <SectionFooter>Edited {edits} times</SectionFooter>
    </Section>
  );
};

const CATEGORIES = [
  ["🍜", "Food"],
  ["🚕", "Transport"],
  ["🏨", "Stay"],
  ["🎟️", "Fun"],
  ["🛒", "Groceries"],
  ["☕", "Coffee"],
  ["🏠", "Home"],
] as const;

export const TileDemo = () => {
  const [picked, setPicked] = useState("Food");
  return (
    <Section>
      <SectionHeader>Picked: {picked}</SectionHeader>
      <SectionContent>
        <TileGrid>
          {CATEGORIES.map(([emoji, name]) => (
            <Tile
              key={name}
              selected={picked === name}
              render={
                <button
                  type="button"
                  aria-pressed={picked === name}
                  onClick={() => setPicked(name)}
                />
              }
            >
              <TileMedia>{emoji}</TileMedia>
              <TileTitle>{name}</TileTitle>
            </Tile>
          ))}
          <Tile>
            <TileDot />
            <TileMedia>🏝️</TileMedia>
            <TileTitle>Bali Trip</TileTitle>
            <TileAction aria-label="Hide Bali Trip">
              <EyeIcon />
            </TileAction>
          </Tile>
          <Tile dashed render={<button type="button" />}>
            <TileMedia>
              <PlusIcon />
            </TileMedia>
            <TileTitle>Create</TileTitle>
          </Tile>
        </TileGrid>
      </SectionContent>
    </Section>
  );
};

/** Each row sits in its own positioned wrapper, as @tanstack/react-virtual does. */
export const VirtualDemo = () => (
  <Section>
    <SectionHeader variant="title">December</SectionHeader>
    <SectionContent style={{ height: 78 * 4 }}>
      {CATEGORIES.slice(0, 4).map(([emoji, name], index) => (
        <div
          key={name}
          className="absolute inset-x-0"
          style={{ transform: `translateY(${index * 78}px)` }}
        >
          <Cell separator={index > 0} render={<button type="button" />}>
            <CellMedia variant="avatar">
              <EmojiTile>{emoji}</EmojiTile>
            </CellMedia>
            <CellContent>
              <CellTitle>{name}</CellTitle>
              <CellDescription className="text-foreground">
                Alex Carter
              </CellDescription>
              <CellCaption>14 Dec</CellCaption>
            </CellContent>
            <CellAside>
              <span className="text-destructive">$24.50</span>
              <CellCaption>share</CellCaption>
            </CellAside>
          </Cell>
        </div>
      ))}
    </SectionContent>
  </Section>
);
