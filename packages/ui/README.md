# @repo/ui

Components that look like native Telegram for iOS or Android. shadcn-style: small parts you compose, Base UI for behavior, Tailwind v4 for styling.

`pnpm --filter ui-gallery dev` opens the docs site (http://127.0.0.1:5180) and the gallery (`/gallery.html`). Merging to main puts both on https://bubuding0809.github.io/banana-split-tma/ through `docs.yml`.

In `apps/ui-gallery/src`, `docs/examples/` has the example shown and copied on each component's page. `pages/` shows every variant, and `blocks/` has whole Banana Split screens. A new component needs an example and an entry in `docs/content.ts`; a test checks this.

## Set up in an app

1. Add `"@repo/ui": "workspace:*"`. The app needs React 19 and Tailwind v4.
2. In the app's CSS:

   ```css
   @import "tailwindcss";
   @import "@repo/ui/globals.css";
   ```

3. Wrap pages in `<Screen>`. Wrap the app in `<SnackbarProvider>` if it shows snackbars.
4. For iOS press states, register one empty touch listener:

   ```ts
   document.addEventListener("touchstart", () => {}, { passive: true });
   ```

```tsx
import {
  Cell,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";

<Section>
  <SectionContent>
    <Cell render={<button type="button" onClick={open} />}>
      <CellContent>
        <CellTitle>Members</CellTitle>
      </CellContent>
      <CellChevron />
    </Cell>
  </SectionContent>
</Section>;
```

## The two looks

`setLook("android")` from `lib/platform` puts `data-platform="android"` on `<html>`. Without it, everything has the iOS look. Android sizes are tokens in `globals.css` where a screen may override them, and `android:` classes in the component otherwise. Every new component needs both: add the Android numbers to `apps/ui-gallery/e2e/android.spec.ts`, and check them in the gallery with the phone button or `?platform=android`.

The numbers come from reading Telegram's Android source. It is GPL, so take measurements only, never code, icons or images.

## Coming from telegram-ui

| `@telegram-apps/telegram-ui`                                              | `@repo/ui`                                                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `AppRoot`                                                                 | none; use `Screen`                                                                         |
| `Section`, `header`, `footer`                                             | `Section`, `SectionHeader`, `SectionContent`, `SectionFooter`                              |
| `Cell` `before` / `after` / `subtitle`                                    | `CellMedia` / `CellAction` / `CellDescription`                                             |
| `Navigation`                                                              | `CellChevron`                                                                              |
| `Info`                                                                    | `CellAside`, `CellCaption`                                                                 |
| `ButtonCell`                                                              | `Cell` with `tone="primary"` and `render={<button type="button" />}`                       |
| `CardCell`                                                                | `PopoverContent`                                                                           |
| `Modal`                                                                   | `Drawer`                                                                                   |
| `Title`, `LargeTitle`, `Text`, `Subheadline`, `Caption`                   | `text-title`, `text-heading`, `text-body`, `text-callout`, `text-footnote`, `text-caption` |
| `Avatar`, `AvatarStack`                                                   | `Avatar` with `AvatarImage` and `AvatarFallback`, `AvatarGroup`                            |
| `IconButton`                                                              | `Button` with `size="icon"` or `size="icon-sm"`                                            |
| `Button` `loading`, `stretched`                                           | `Button` `loading`, `className="w-full"`                                                   |
| `SegmentedControl`, `TabsList`                                            | `Tabs`                                                                                     |
| `Selectable`, `Radio`                                                     | `RadioGroupItem`                                                                           |
| `Checkbox`, `Switch`, `Input`, `Textarea`, `Badge`, `Skeleton`, `Spinner` | same names                                                                                 |
| `Chip`                                                                    | `ChipGroup`, `Chip`                                                                        |
| `Placeholder`                                                             | `Empty`                                                                                    |
| `Snackbar`                                                                | `useSnackbar().show()`                                                                     |
| `Steps`                                                                   | `Steps`                                                                                    |
| `Tooltip`                                                                 | `Popover`                                                                                  |
| `Blockquote`                                                              | `Quote`                                                                                    |
| `Divider`                                                                 | none between rows; `Separator` elsewhere                                                   |
| `--tgui--safe_area_inset_bottom`                                          | `env(safe-area-inset-bottom)`                                                              |

In a virtualized list, pass `separator={index > 0}` to each `Cell`, because every row has its own wrapper. `Drawer` slides up even if it mounts already open; unmount it from `onOpenChangeComplete`, not from `onOpenChange`.

## Theme

Light is the default. Put `dark` on `<html>` for dark; popups render into `<body>`, so a class further down does not reach them.

`telegramThemeVars()` in `lib/telegram-theme` turns the SDK's `themeParams.state` into CSS variables. Set them on `<html>` too, and toggle `dark` from `themeParams.isDark`.

## Rules

- Do not redefine Tailwind defaults (`--radius-md`, `--text-sm`, the `dark:` variant) in `globals.css`. Apps rely on them outside this library.
- Components use tokens such as `bg-card`, never `dark:` classes.
- New text sizes must be added to `lib/utils.ts`, or `cn()` mistakes them for colors.
- This package does not import tRPC or the router. Only `src/telegram` imports the Telegram SDK, which is an optional peer dependency.
- The Telegram clients are GPL v2. Read them for sizes and colors. Do not translate their code or copy their icons.

## Telegram

`@repo/ui/telegram` connects the components to a Mini App: `TelegramScreen`, `TelegramDrawer`, `ConfirmDialog`, `useBackButton` and `useBottomButton`. The app initializes and mounts the SDK. The tests for these are in `apps/web`.

## The npm package

The same source is published as `@banananasplitz/ui`. `pnpm --filter @repo/ui build:package` writes it to `dist/`, with the README and license from `npm/`.

To release, raise `version` in `package.json`, add it to `npm/CHANGELOG.md` and merge to main. The `publish-ui` job in `deploy.yml` publishes a version that npm does not have yet.

npm only lets the pipeline publish a package that already exists, so the first version is published by hand:

1. `npm login`, as an owner of the `banananasplitz` scope.
2. `pnpm --filter @repo/ui build:package`, then `npm publish --access public` in `packages/ui/dist`.

Before the first release through the pipeline, open the package settings on npmjs.com and add a trusted publisher: GitHub Actions, user `bubuding0809`, repository `banana-split-tma`, workflow `deploy.yml`, with direct `npm publish` allowed. npm drops it if nothing is published within 2 days, so add it just before you merge a new version.

## Tests

- `pnpm --filter @repo/ui test`: unit tests.
- `pnpm --filter ui-gallery test:e2e`: layout against native measurements, behavior, keyboard, animation and accessibility, in WebKit and Chromium. CI does not run these.
- Headless WebKit does not draw glass blur. Check it on a phone, on the docs site.
