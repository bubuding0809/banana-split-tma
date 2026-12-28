# Android look

**Date:** 2026-12-28
**Status:** RQ set the goal to build it on 2026-12-28. The calls under "Settled after the builder check" are the agent's.
**Size:** A project. `packages/ui`, `apps/ui-gallery` and sizing in `apps/web`. No API or database change.
**Preview:** https://claude.ai/artifact/WUXvhdCw7EK541JBzHPCxA (private to RQ), pictures in the deck next to this file

## Why

Our components copy Telegram for iOS, and Android users get them too. RQ finds that "a bit weird". Android users should see something that fits the Telegram app around it.

About 11% of phone requests came from Android in one day of Vercel data (207 of 1,806). Those are requests, not people. Logging the client type is separate work and will give a better number.

This replaces the "no Android look" non-goal in `2026-12-22-native-ui-library-design.md`.

## Goals

- In Telegram for Android, every Mini App screen except Wrapped uses the Android look from the first frame.
- iPhone, desktop and web Telegram look exactly as they do today.
- Screens are written once. A screen does not ask which platform it is on, except where a size has to be a number in JavaScript.
- The gallery shows both looks, and tests hold the Android sizes in place.

## Not in this round

- Different features, wording or navigation per platform.
- Android's own date picker, haptics or page transitions.
- Wrapped, the homepage, the admin app, and the bot's messages.
- A look for Telegram Desktop.
- A setting that lets users choose.

It has failed if iPhone users notice a change, or if feature screens fill up with platform checks.

## Constraints

- Telegram's clients are GPL. Read them for sizes and behaviour only. Do not copy code, icons, images or fonts.
- Colours come from the user's Telegram theme (`telegramThemeVars`). The Android colours below are only for when Telegram sends none.
- `platform` is not signed by Telegram. Use it for looks, never for access.
- The library is on npm as `@banananasplitz/ui`. People who use it now must see no change unless they turn the Android look on.
- RQ's phone screenshots stay out of the repo and off public links.

## Approaches

| | What it is | Trade-off |
|---|---|---|
| **A. One library, two looks (picked)** | The page is marked with the platform. Sizes and shapes switch in CSS; a few components behave differently inside | Every new component has to be checked in both looks |
| B. Two sets of components | Separate iOS and Android components behind one name | Closest match, but about 45 components to write and fix twice |
| C. Sizes only | Change corners, margins and fonts, nothing else | Cheap, but switches, dialogs and the press effect still feel like an iPhone |

RQ suggested the shape of A ("our component just renders different") and gave the go-ahead on 2026-12-28.

## How it works

**Which look.** `android` and `android_x` get Android. Everything else, including an unknown or missing platform, gets iOS.

**Marking the page.** `apps/web` reads the launch params in `main.tsx`, before React renders, and sets `data-platform="android"` on `<html>`. This must not throw outside Telegram. For iOS it sets nothing, so today's CSS applies untouched. It stays for the whole visit, except on Wrapped. The homepage is not marked, because it only opens outside Telegram.

**In the library.**

- `lib/platform.ts`: `platformLook(platform)` returns `"ios"` or `"android"`, `setLook(look)` marks the page, `getLook()` reads it.
- `styles/globals.css`: the Android tokens under `[data-platform="android"]`, and an `android:` Tailwind variant for one-off differences inside components. Rules live with the component they change wherever the variant can express them.
- New tokens where sizes are fixed today: page margin (16 on iOS, 12 on Android), gap between cards (24 and 12) and value colour in rows (grey, and accent on Android). The iOS values equal today's.
- `--section-label` falls back to the accent colour on Android when Telegram sends no section header colour. On iOS it still falls back to grey.
- Nothing is exported under a new component name. Props stay the same.

**In the app.** Screens that repeat library sizes by hand (`mx-4`, `pl-[68px]`, `min-h-[58px]` and similar) use the tokens instead. `TransactionList.tsx` needs row heights as numbers, so it picks from two sets using `getLook()`.

**Seeing it without an Android phone.** The gallery gets an iOS/Android switch, also as `?platform=android`. In development only, `apps/web` accepts `?look=android`, so the look can be tested in the iOS simulator. Production ignores it.

## What changes on Android

Sizes are in CSS pixels, which equal Android's dp. They come from Telegram for Android 13.4.6. "Seen" means published screenshots of version 12.4.0 (February 2026) agree; the rest is from the code only.

| Part | Android | iOS today | Seen |
|---|---|---|---|
| Font | Roboto (the system font); headings medium, 500 | San Francisco, semibold | yes |
| Text sizes | See the next table | | yes |
| Cards | 12 from the edges, corners 16, 12 apart | 16, 26, 24 | yes |
| Small card title | Inside the card, accent colour, 14 medium | Above the card, grey | yes |
| Large heading ("Debts", month names) | Above the card, text colour, medium | The same, semibold | no |
| Footer note | 14, 10 above it | 13 | no |
| Row | 50 high, 60 with two lines | 52 and up | yes |
| Row icon | 28 wide, corners 10, 18 from the card edge, text at 65 | 30, text at 61 | yes |
| Arrow at the end | None | Chevron | yes |
| Value at the end | Accent colour if the row opens something | Grey | yes |
| Lines between rows | None between rows with a coloured icon, unless they have a switch. Others run to the card's right edge | Between all rows | yes |
| Press | A ripple from the finger | Highlight, or buttons that grow | no |
| Switch | 31 x 14 track with a 20 thumb, accent colour | iOS switch, green | no |
| Radio | Ring and dot | Check mark | no |
| Main button | 48 high, fully round, 14 medium, no shadow | 52, 17 | no |
| Tabs | Selected tab tinted with 12% accent, accent text | Grey lens | partly |
| Drawer | Corners 24, title left at 20 medium, close button right without a circle, opens in 400 ms | Corners 38, title centred, close left | no |
| Confirm dialog | Screen width minus 48 (446 at most), corners 12, title 20, text buttons on the right, 40 high | Two filled buttons | no |

Text tokens, size and line height:

| Token | Android | iOS today |
|---|---|---|
| hero | 44/50 | 44/50 |
| title | 28/34 | 28/34 |
| heading | 20/26 | 22/28 |
| body | 16/21 | 17/22 |
| callout | 14/19 | 15/20 |
| footnote | 13/17 | 14/18 |
| caption | 13/16 | 13/16 |

`CellDescription`, the usual second line of a row, uses callout on iOS. On Android it is 13/17, set in the component.

Fallback colours:

| Token | Light | Dark |
|---|---|---|
| Page and drawer | `#f1f1f3` | `#151e27` |
| Card | `#ffffff` | `#1d2733` |
| Text | `#1a1d21` | `#ffffff` |
| Secondary text | `#82868a` | `#7d8b99` |
| Accent (buttons, switches) | `#229af0` | today's dark `--primary` |
| Accent text (titles, values) | `#298acf` | `#79c4fc` |
| Destructive | `#cc2929`, `#cc4747` in dialogs | `#ee686f` |

### Rules for parts not in the table

- Menus, popovers, snackbars, sliders, steppers and skeletons take the new tokens and the ripple, and otherwise keep their shape.
- Frosted glass goes solid on Android, except the tab bar and floating bar.
- Swiping a row for actions stays, and so does dragging a drawer down. Telegram for Android has both.
- Money colours stay red and green.
- The ripple starts where the finger lands, spreads over 320 ms and fades over 260 ms after release. It stays inside the element's corners. Scrolling cancels it. A disabled element has none. With reduced motion, the element tints instead.
- Colours follow Telegram, also where Telegram's own contrast is low. We do not correct a user's theme.
- Tap areas do not shrink below 44.

### Settled after the builder check

- **Wrapped keeps the iOS look.** Its films place library parts by hand. The route takes the mark off while it is open and puts it back after.
- **Titles with Banana stay above the card.** Banana sits on the card's top edge, so there has to be an edge. They use the Android colour and size. A form can therefore show both title styles.
- **The 66 px transaction row** is in four places that must agree: `TransactionList.tsx`, the skeleton in `TransactionRow.tsx`, and the `make-room` animation in `index.css`, plus the row itself. Real rows are measured after they render, so the numbers in the list are first guesses.

### Full screen

Telegram draws its own Back and menu buttons over the Mini App. On Android they are dark pills, 30 high and 8 below the status bar. Our title already sits between them in a 96 high space. Check on Android that it lines up; change the number only for Android if it doesn't.

## Order of work

1. **Library and gallery.** Tokens, components, ripple, the gallery switch and tests. The app does not mark the page yet, so users see nothing new. Bump `@repo/ui` to 0.2.0, with a changelog entry and a README section.
2. **App sizes.** Replace hand-written sizes with tokens. This must not change iOS.
3. **Turn it on.** Mark the page in `main.tsx`, add the Android row heights, update `AGENTS.md`. Merge only after RQ has seen it and said yes.

Each step is its own PR. Undoing step 3 puts everyone back on the iOS look.

## Testing

- The existing iOS size tests pass without being edited.
- Step 1: screenshots of every gallery page before and after. iOS must match pixel for pixel.
- Step 2: the gallery does not use `apps/web`, so it proves nothing here. Check that every class that was replaced compiles to the same iOS value, and compare real app screens before and after.
- New Android size tests in the gallery, one for each row in the table that has a number.
- The accessibility checks run in both looks, light and dark. They do not check contrast.
- The gallery tests do not run in CI, so run them by hand for each PR.
- `platformLook` is tested with every Telegram platform name, an unknown one and none.
- The agent tests the main flows in the iOS simulator with `?look=android`: add an expense, open and delete one, settle a debt, change settings.
- Before step 3 merges, someone opens it in Telegram for Android. The Mac has no Android emulator, and screenshots of switches, drawers, dialogs and the ripple are still missing, so this is the first real comparison for those. Compare each side by side with Telegram's own Settings.

## Left to the builder

- Which differences use the `android:` variant and which use a token.
- Whether the ripple is one page-level listener or a hook. The preview used one listener.
- How the gallery switch looks.

The preview's CSS was a quick experiment that overrides components from outside. Use its numbers, not its code.
