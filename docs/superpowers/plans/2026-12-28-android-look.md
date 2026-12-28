# Android look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Telegram for Android users see an Android look; everyone else sees exactly what they see today.

**Architecture:** `<html data-platform="android">` switches the look. Sizes that callers override become CSS variables in `globals.css` (`mx-(--page-x)`), so `cn()` can still replace them. Everything else uses an `android:` variant next to the class it changes. One page-level listener draws the ripple.

**Tech Stack:** Tailwind v4, Base UI, Playwright, Vitest, Telegram iOS simulator on the test network.

**Spec:** `docs/superpowers/specs/2026-12-28-android-look-design.md`

## Global Constraints

- iOS must match pixel for pixel. The existing size tests are not edited.
- No code, icons, images or fonts from Telegram's clients.
- `platform` decides looks only, never access.
- Nothing merges that turns the look on until RQ says so.

## Review Focus

- Launch params missing or broken: the page opens with the iOS look and does not throw (Task 1).
- A finger that starts a scroll on a row: no ripple (Task 2).
- Leaving Wrapped: the Android look comes back (Task 4).
- A Telegram theme without a section header colour: titles use the accent (Task 1).
- 320 px wide Android phones: nothing overflows (Task 3).

### Task 0: Baselines

- [ ] Screenshot every gallery page, block and open popup, light and dark, before any change.
- [ ] Screenshot the real app's screens against the local test stack, platform `ios`, before any change.

### Task 1: Which look

**Files:** Create `packages/ui/src/lib/platform.ts`, `platform.test.ts`; modify `lib/telegram-theme.ts`, `styles/globals.css`.

**Produces:** `type Look = "ios" | "android"`, `platformLook(platform?: string): Look`, `setLook(look: Look): void`, `getLook(): Look`, `telegramThemeVars(colors, look?: Look)`, the `android:` variant, `--page-x`, `--section-gap`, `--cell-min-h`.

- [ ] Tests: `android` and `android_x` give `"android"`; `ios`, `macos`, `tdesktop`, `web`, `weba`, `webk`, `unigram`, `unknown`, `""` and `undefined` give `"ios"`. `telegramThemeVars` without `sectionHeaderTextColor` gives `--section-label` the hint colour on iOS and the accent on Android.
- [ ] Run, see them fail, implement, run again.

### Task 2: Components and ripple

**Files:** Modify `packages/ui/src/components/*`; create `packages/ui/src/lib/ripple.ts` (`startRipple(): () => void`, called by `setLook`).

- [ ] Every row of the spec's table, in the component it belongs to.
- [ ] Gallery: iOS/Android button and `?platform=android`.
- [ ] Compare with the Task 0 gallery pictures: zero different pixels on iOS.

### Task 3: Gallery tests

**Files:** Create `apps/ui-gallery/e2e/android.spec.ts`; modify `helpers.ts`, `a11y.spec.ts`.

- [ ] One assertion for each number in the spec's table. Ripple: appears on press, goes after release, none on scroll, none when disabled.
- [ ] Accessibility, 320 px and touch-target checks run in both looks.

### Task 4: The app

**Files:** Modify `apps/web/src/main.tsx`, screens that repeat library sizes, `TransactionList.tsx`, `TransactionRow.tsx`, `index.css`, `routes/_tma/wrapped.tsx`; create `apps/web/src/utils/look.ts` (`applyLook(): void`).

- [ ] Tests for `applyLook`: real platform, broken launch params, `?look=android` in development only.
- [ ] Replace sizes, compare with the Task 0 app pictures: zero different pixels on iOS.
- [ ] Wrapped takes the mark off and puts it back.

### Task 5: Prove it

- [ ] Real app with platform `android`: every screen, light and dark, compared with the preview and Telegram's numbers.
- [ ] iOS simulator, Telegram test network: main flows in both looks.
- [ ] `turbo lint check-types`, unit tests, gallery tests, package build. Changelog, README, `AGENTS.md`, version 0.2.0.
- [ ] Review by a fresh reviewer, fix, open the PRs.
