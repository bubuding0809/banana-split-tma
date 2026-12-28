# Changelog

## 0.2.0

- New Android look. `setLook("android")` from `lib/platform` switches every component: titles inside cards, thinner rows, Android switches, radio buttons, drawers and dialogs, and a ripple on touch. iOS is still the default and looks the same as before.
- `platformLook(platform)` picks the look from Telegram's launch params.
- New CSS variables `--page-x` and `--section-gap` hold the page margin and the gap between cards.

## 0.1.1

- New `ChipButton`: looks like a chip, but opens something.
- `Chip` has `variant="card"` for use on the page background.
- `useBottomButton` has `shine` and `position`.
- Tall menus stay below Telegram's buttons in full screen.
- A short page in `TelegramScreen` no longer scrolls when it has a header above it.

## 0.1.0

First version.
