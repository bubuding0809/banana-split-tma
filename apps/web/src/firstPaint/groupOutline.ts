/**
 * The group page before it is there: the same boxes in the same places. A
 * string, because the page shows it before React has loaded (see
 * ./inline.ts), and React then shows it again. Keep it in step with GroupPage.
 */

// Invisible text has the size of the real text, so it also wraps like it.
const bone = (text: string) =>
  `<span class="bg-press box-decoration-clone rounded-[6px] text-transparent">${text}</span>`;

const cell = (media: string, title: string, caption: string) =>
  `<div data-slot="cell" class="text-body relative flex min-h-(--cell-min-h,52px) w-full items-center py-(--cell-py,15px) pr-(--cell-pr,16px) pl-(--cell-pl,16px)">${media}<span data-slot="cell-content" class="flex min-w-0 flex-1 flex-col"><span class="truncate">${bone(title)}</span><span class="text-footnote android:pe-8 pe-16">${bone(caption)}</span></span></div>`;

const picture = `<span data-slot="cell-media" data-variant="avatar-lg" class="android:w-[66px] flex w-16 flex-none"><span class="bg-press size-[52px] rounded-full"></span></span>`;
const tile = `<span data-slot="cell-media" class="android:w-[47px] -my-1 flex w-[45px] flex-none"><span class="bg-press size-(--icon-tile,30px) rounded-(--icon-tile-radius,8px)"></span></span>`;
const person = `<div data-slot="cell" class="text-body relative flex min-h-(--cell-min-h,52px) w-full items-center py-(--cell-py,15px) pr-(--cell-pr,16px) pl-(--cell-pl,16px)"><span data-slot="cell-media" data-variant="avatar" class="android:w-[54px] flex w-[51px] flex-none self-start"><span class="bg-press size-10 rounded-full"></span></span><span data-slot="cell-content" class="flex min-w-0 flex-1 flex-col gap-1.5"><span class="bg-press h-3.5 w-28 rounded-[6px]"></span><span class="bg-press h-4 w-20 rounded-[6px]"></span></span></div>`;

const card = (rows: string, className: string) =>
  `<div class="mx-(--page-x) ${className}"><div class="rounded-card bg-card overflow-hidden">${rows}</div></div>`;
const button = `<span class="bg-primary/15 android:h-12 android:rounded-[24px] h-13 rounded-[26px]"></span>`;
const people = `<div class="text-body mx-(--page-x) px-4 pb-[9px] font-semibold">${bone("🚨 Debts")}</div>${card(person + person, "mb-(--section-gap)")}`;

/** `hasHeader` is for phones, where the page starts below Telegram's buttons. */
export const groupOutline = (hasHeader: boolean) =>
  `<div data-outline aria-hidden="true" class="bg-background text-foreground fixed inset-0 z-30 overflow-hidden antialiased ${hasHeader ? "pt-24" : ""}">${
    hasHeader
      ? `<span class="text-callout absolute inset-x-0 top-[58px] text-center font-semibold">👥 Group</span>`
      : ""
  }${card(
    cell(picture, "Group name", "3 members") +
      cell(tile, "Snapshots", "See what you have spent") +
      cell(tile, "Simplify debts", "Combine debts to simplify payments"),
    "mb-4 mt-2"
  )}<div class="mx-(--page-x) mb-4 grid grid-cols-2 gap-2.5">${button}${button}</div><div class="px-(--page-x) pb-3 pt-1"><div class="bg-card h-10 rounded-full"></div></div>${people}${people}</div>`;
