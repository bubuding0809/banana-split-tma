import type { ComponentType } from "react";
import * as charts from "./charts";
import * as controls from "./controls";
import * as display from "./display";
import * as inputs from "./inputs";
import * as lists from "./lists";
import * as popups from "./popups";

export interface Page {
  id: string;
  title: string;
  Demo: ComponentType;
}

export const GROUPS: { title: string; pages: Page[] }[] = [
  {
    title: "Lists",
    pages: [
      { id: "cell", title: "Section and cell", Demo: lists.CellDemo },
      { id: "avatar", title: "Avatar", Demo: lists.AvatarDemo },
      { id: "icon-tile", title: "Icon tile", Demo: lists.IconTileDemo },
      { id: "accordion", title: "Accordion", Demo: lists.AccordionDemo },
      { id: "tile", title: "Tile", Demo: lists.TileDemo },
      { id: "virtual", title: "Virtualized rows", Demo: lists.VirtualDemo },
      { id: "swipe-actions", title: "Swipe actions", Demo: lists.SwipeDemo },
    ],
  },
  {
    title: "Controls",
    pages: [
      { id: "button", title: "Button", Demo: controls.ButtonDemo },
      { id: "switch", title: "Switch", Demo: controls.SwitchDemo },
      { id: "checkbox", title: "Checkbox", Demo: controls.CheckboxDemo },
      { id: "radio-group", title: "Radio group", Demo: controls.RadioDemo },
      { id: "tabs", title: "Tabs", Demo: controls.TabsDemo },
      { id: "chip-group", title: "Chip group", Demo: controls.ChipDemo },
      { id: "option-card", title: "Option card", Demo: controls.OptionDemo },
      { id: "stepper", title: "Stepper", Demo: controls.StepperDemo },
      { id: "slider", title: "Slider", Demo: controls.SliderDemo },
    ],
  },
  {
    title: "Inputs",
    pages: [
      { id: "input", title: "Input", Demo: inputs.InputDemo },
      { id: "amount-input", title: "Amount input", Demo: inputs.AmountDemo },
      { id: "number-pad", title: "Number pad", Demo: inputs.NumberPadDemo },
      { id: "emoji-grid", title: "Emoji grid", Demo: inputs.EmojiDemo },
      { id: "date-input", title: "Date input", Demo: inputs.DateDemo },
      { id: "select", title: "Select", Demo: inputs.SelectDemo },
    ],
  },
  {
    title: "Popups",
    pages: [
      { id: "drawer", title: "Drawer", Demo: popups.DrawerDemo },
      { id: "alert-dialog", title: "Alert dialog", Demo: popups.AlertDemo },
      { id: "dropdown-menu", title: "Dropdown menu", Demo: popups.MenuDemo },
      { id: "popover", title: "Popover", Demo: popups.PopoverDemo },
      { id: "snackbar", title: "Snackbar", Demo: popups.SnackbarDemo },
    ],
  },
  {
    title: "Display",
    pages: [
      { id: "page-header", title: "Page header", Demo: display.HeaderDemo },
      { id: "action-bar", title: "Action bar", Demo: display.ActionDemo },
      { id: "timeline", title: "Timeline", Demo: display.TimelineDemo },
      { id: "split-bar", title: "Split bar", Demo: charts.SplitDemo },
      { id: "bar-chart", title: "Bar chart", Demo: charts.BarDemo },
      { id: "floating-bar", title: "Floating bar", Demo: display.FloatingDemo },
      { id: "code-block", title: "Code block", Demo: display.CodeDemo },
      { id: "badge", title: "Badge", Demo: display.BadgeDemo },
      { id: "steps", title: "Steps", Demo: display.StepsDemo },
      { id: "banner", title: "Banner and quote", Demo: display.BannerDemo },
      { id: "empty", title: "Empty", Demo: display.EmptyDemo },
      { id: "loading", title: "Loading", Demo: display.LoadingDemo },
    ],
  },
];
