import type { ReactNode } from "react";
import { Block, Code, Mono, PageTitle, Text } from "./parts";
import colors from "./snippets/colors.css?snippet";
import firstPage from "./snippets/first-page.tsx?snippet";
import install from "./snippets/install.sh?snippet";
import press from "./snippets/press.ts?snippet";
import sdk from "./snippets/sdk.sh?snippet";
import setup from "./snippets/setup.css?snippet";
import telegramPage from "./snippets/telegram-page.tsx?snippet";
import telegramSetup from "./snippets/telegram-setup.ts?snippet";

const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="bg-card rounded-card overflow-x-auto">
    <table className="text-callout w-full border-collapse text-left">
      <thead>
        <tr className="text-section-label">
          {head.map((title) => (
            <th key={title} scope="col" className="px-5 py-3 font-semibold">
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-border border-t">
            {row.map((cell, column) => (
              <td key={column} className="px-5 py-3 align-top">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Install = () => (
  <>
    <PageTitle title="Install">
      You need React 19 and Tailwind CSS v4 in your project.
    </PageTitle>
    <Block title="1. Add the package">
      <Code snippet={install} />
    </Block>
    <Block title="2. Add the styles">
      <Text>In your main CSS file, after Tailwind:</Text>
      <Code snippet={setup} />
    </Block>
    <Block title="3. Build a page">
      <Text>
        Import each component from its own path. The examples on this site also
        use icons from <Mono>lucide-react</Mono>. Any icon set works.
      </Text>
      <Code snippet={firstPage} />
    </Block>
    <Block title="4. Show presses on iPhone">
      <Text>
        Safari only shows a row as pressed if the page listens for touches. Run
        this once when your app starts:
      </Text>
      <Code snippet={press} />
    </Block>
  </>
);

const TOKENS = [
  ["background", "Page"],
  ["card", "Cards and rows"],
  ["foreground", "Text"],
  ["muted-foreground", "Quiet text"],
  ["primary", "Buttons and links"],
  ["destructive", "Delete, money you owe"],
  ["success", "Done, money you are owed"],
  ["muted", "Gray fills"],
  ["border", "Hairlines"],
];

const Colors = () => (
  <>
    <PageTitle title="Colors and dark mode">
      Every component takes its colors from a few CSS variables.
    </PageTitle>
    <Block title="Dark mode">
      <Text>
        Light is the default. For dark, put the class <Mono>dark</Mono> on{" "}
        <Mono>{"<html>"}</Mono>. Popups are added to the end of the page, so a
        class further down does not reach them. Inside Telegram,{" "}
        <Mono>TelegramScreen</Mono> does this for you.
      </Text>
    </Block>
    <Block title="Your own colors">
      <Text>Set the variables after the import, for light and for dark.</Text>
      <Code snippet={colors} />
    </Block>
    <Block title="The variables">
      <Text>
        You can also use them in Tailwind, for example{" "}
        <Mono>text-muted-foreground</Mono> or <Mono>bg-card</Mono>.
      </Text>
      <Table
        head={["Color", "Variable", "Used for"]}
        rows={TOKENS.map(([name, use]) => [
          <span
            key="swatch"
            className="border-border block size-7 rounded-full border"
            style={{ background: `var(--${name})` }}
          />,
          <Mono key="name">{`--${name}`}</Mono>,
          use,
        ])}
      />
    </Block>
  </>
);

const Telegram = () => (
  <>
    <PageTitle title="Inside Telegram">
      Connects the components to Telegram&apos;s colors, its Back button and its
      bottom buttons.
    </PageTitle>
    <Block title="1. Add the Telegram SDK">
      <Text>This works with version 2 of the SDK.</Text>
      <Code snippet={sdk} />
    </Block>
    <Block title="2. Start it once">
      <Text>Do this before you render your app.</Text>
      <Code snippet={telegramSetup} />
    </Block>
    <Block title="3. Use the Telegram parts">
      <Code snippet={telegramPage} />
      <Table
        head={["Name", "What it does"]}
        rows={[
          [
            <Mono key="name">TelegramScreen</Mono>,
            "A page in the user's own Telegram colors, light or dark.",
          ],
          [
            <Mono key="name">TelegramDrawer</Mono>,
            "A drawer that closes with Telegram's Back button and hides its bottom buttons.",
          ],
          [
            <Mono key="name">ConfirmDialog</Mono>,
            "Asks before something that cannot be undone. Back cancels.",
          ],
          [
            <Mono key="name">useBackButton</Mono>,
            "Shows Telegram's Back button. An open drawer closes first.",
          ],
          [
            <Mono key="name">useBottomButton</Mono>,
            "Shows Telegram's own button at the bottom, main or secondary.",
          ],
        ]}
      />
    </Block>
    <Block title="Outside Telegram">
      <Text>
        The SDK throws an error in a normal browser. Use <Mono>Screen</Mono> and{" "}
        <Mono>Drawer</Mono> there.
      </Text>
    </Block>
  </>
);

const RENAMED = [
  ["AppRoot", "Screen or TelegramScreen"],
  [
    "Cell before / after / subtitle",
    "CellMedia / CellAction / CellDescription",
  ],
  ["Navigation", "CellChevron"],
  ["Info", "CellAside with CellCaption"],
  ["ButtonCell", 'Cell with tone="primary" and a button in render'],
  ["Modal", "Drawer or TelegramDrawer"],
  ["Title, Text, Caption", "Tailwind: text-title, text-body, text-caption"],
  ["IconButton", 'Button with size="icon"'],
  ["Button stretched", 'Button with className="w-full"'],
  ["SegmentedControl, TabsList", "Tabs"],
  ["Selectable, Radio", "RadioGroupItem"],
  ["Placeholder", "Empty"],
  ["Snackbar", "useSnackbar().show()"],
  ["Tooltip", "Popover"],
  ["Blockquote", "Quote"],
  ["Divider", "Not needed between rows. Separator elsewhere"],
];

const Moving = () => (
  <>
    <PageTitle title="Coming from telegram-ui">
      What replaces each part of @telegram-apps/telegram-ui.
    </PageTitle>
    <Text>
      Avatar, Badge, Banner, Checkbox, Input, Progress, Section, Skeleton,
      Slider, Spinner, Steps, Switch and Textarea keep their names. The parts
      inside them can differ, so check the example.
    </Text>
    <div className="h-6" />
    <Table
      head={["telegram-ui", "This library"]}
      rows={RENAMED.map(([from, to]) => [<Mono key="from">{from}</Mono>, to])}
    />
  </>
);

export const GUIDES = [
  { id: "install", title: "Install", Page: Install },
  { id: "colors", title: "Colors and dark mode", Page: Colors },
  { id: "telegram", title: "Inside Telegram", Page: Telegram },
  { id: "telegram-ui", title: "Coming from telegram-ui", Page: Moving },
];
