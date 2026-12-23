# @banananasplitz/ui

React components that look like native Telegram for iOS, for Telegram Mini Apps. Behavior comes from [Base UI](https://base-ui.com), styling from Tailwind CSS v4. The parts are small and you compose them, like in shadcn/ui.

This is an early version, so names can still change. It is not affiliated with Telegram.

## Install

You need React 19 and Tailwind CSS v4 in your project.

```bash
npm install @banananasplitz/ui
```

Add one line to your CSS, after Tailwind:

```css
@import "tailwindcss";
@import "@banananasplitz/ui/globals.css";
```

## Use

Import each component from its own path:

```tsx
import {
  Cell,
  CellChevron,
  CellContent,
  CellTitle,
} from "@banananasplitz/ui/components/cell";
import { Screen } from "@banananasplitz/ui/components/screen";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@banananasplitz/ui/components/section";

export const Settings = () => (
  <Screen>
    <Section>
      <SectionHeader>Group</SectionHeader>
      <SectionContent>
        <Cell render={<button type="button" onClick={() => {}} />}>
          <CellContent>
            <CellTitle>Members</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
      </SectionContent>
    </Section>
  </Screen>
);
```

Wrap the app in `SnackbarProvider` from `components/snackbar` if you show snackbars.

For dark mode, put the class `dark` on `<html>`. Drawers and menus render into `<body>`, so a class further down does not reach them.

## Components

`accordion`, `action-bar`, `alert-dialog`, `amount-input`, `avatar`, `badge`, `banner`, `bar-chart`, `button`, `cell`, `checkbox`, `chip-group`, `code-block`, `date-input`, `drawer`, `dropdown-menu`, `emoji-grid`, `emoji-tile`, `empty`, `floating-bar`, `icon-tile`, `input`, `option-card`, `page-header`, `popover`, `progress`, `quote`, `radio-group`, `screen`, `section`, `select`, `separator`, `skeleton`, `slider`, `snackbar`, `spinner`, `split-bar`, `stepper`, `steps`, `swipe-actions`, `switch`, `tabs`, `tile`, `timeline`.

[See them all in the gallery](https://blob-cli.vercel.app/banana-ui-gallery-RoNNOl9twfMPofUVrwcUm7A7XQjGdT.html). The [gallery source](https://github.com/bubuding0809/banana-split-tma/tree/main/apps/ui-gallery/src) has an example of each one.

## Telegram

These need the Telegram SDK:

```bash
npm install @telegram-apps/sdk-react@2
```

Start the SDK once, before you render:

```ts
import {
  backButton,
  init,
  mainButton,
  miniApp,
  secondaryButton,
  themeParams,
} from "@telegram-apps/sdk-react";

init();
backButton.mount();
mainButton.mount();
secondaryButton.mount();
themeParams.mount();
miniApp.mount.ifAvailable();
```

Then import from `@banananasplitz/ui/telegram`:

- `TelegramScreen`: use it instead of `Screen`. It applies the user's Telegram colors and dark mode.
- `TelegramDrawer`: a drawer that closes with Telegram's Back button.
- `ConfirmDialog`: asks before something that cannot be undone.
- `useBackButton(onBack)`: Telegram's Back button. An open drawer goes first.
- `useBottomButton("main" | "secondary", { text, onClick })`: Telegram's own buttons at the bottom.

```tsx
import { TelegramScreen, useBottomButton } from "@banananasplitz/ui/telegram";

const Form = ({ save }: { save: () => void }) => {
  useBottomButton("main", { text: "Save", onClick: save, variant: "success" });
  return <TelegramScreen>…</TelegramScreen>;
};
```

Outside Telegram the SDK throws, so use `Screen` and `Drawer` there.

## License

MIT
