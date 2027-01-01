/**
 * The group page before it is there: the same boxes in the same places. A
 * string, because the page shows it before React has loaded (see
 * ./inline.ts), and React then shows it again. Keep it in step with GroupPage.
 */

const bone = (size: string) =>
  `<span class="bg-press block flex-none rounded-[6px] ${size}"></span>`;
const dot = (size: string) =>
  `<span class="bg-press block flex-none rounded-full ${size}"></span>`;

const space = `<div class="flex w-[74px] flex-none flex-col items-center gap-3 pt-2.5">${dot("size-[50px]")}${bone("h-3 w-12")}</div>`;

const total = `<div class="rounded-card bg-card/60 mx-(--page-x) mb-3 px-4 pb-3.5 pt-3"><div class="flex min-h-8 items-center justify-between">${bone("h-5 w-32")}<div class="flex gap-2">${dot("h-8 w-28")}${dot("size-8")}</div></div><div class="mt-1 flex h-[52px] items-center">${bone("h-9 w-40")}</div>${dot("mt-2.5 h-2.5")}<div class="text-footnote min-h-lh mt-2"></div></div>`;

const person = `<div data-slot="cell" class="text-body relative flex min-h-(--cell-min-h,52px) w-full items-center py-(--cell-py,15px) pr-(--cell-pr,16px) pl-(--cell-pl,16px)"><span data-slot="cell-media" data-variant="avatar" class="android:w-[54px] flex w-[51px] flex-none self-start">${dot("size-10")}</span><span data-slot="cell-content" class="flex min-w-0 flex-1 flex-col gap-1.5">${bone("h-3.5 w-28")}${bone("h-4 w-20")}</span></div>`;
const people = `<div class="mb-8"><div class="flex h-8 px-4 pt-1">${bone("h-4 w-24")}</div><div class="relative px-[5px]">${person}${person}</div></div>`;

const sheet = `<div class="bg-card flex-1 rounded-t-[28px] pt-2.5"><div class="px-4 pb-4 pt-1"><div class="bg-muted h-10 rounded-full"></div></div><div class="h-1.5"></div>${people}${people}</div>`;

const actions = `<div class="px-(--page-x) absolute inset-x-0 bottom-0 flex justify-end gap-2.5 pb-[max(16px,env(safe-area-inset-bottom))]"><span class="bg-muted android:h-12 h-13 w-[108px] rounded-full"></span><span class="bg-primary/50 android:h-12 h-13 w-[146px] rounded-full"></span></div>`;

/** `isPhone` is for phones, where the page starts below Telegram's buttons. */
export const groupOutline = (isPhone: boolean) =>
  `<div data-outline aria-hidden="true" class="bg-background text-foreground fixed inset-0 z-50 flex flex-col overflow-hidden antialiased ${isPhone ? "pt-24" : ""}">${
    isPhone
      ? `<span class="text-callout absolute inset-x-0 top-[58px] text-center font-semibold">👥 Group</span>`
      : ""
  }<div class="flex gap-0.5 pb-3 pl-2.5 ${isPhone ? "pt-1" : "pt-3"}"><div class="flex h-[90px] gap-0.5">${space.repeat(6)}</div></div>${total}${sheet}${actions}</div>`;
