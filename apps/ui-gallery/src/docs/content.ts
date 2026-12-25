export interface ComponentPage {
  /** File name in packages/ui/src/components, and of the example. */
  id: string;
  title: string;
  text: string;
  /** Things that are easy to get wrong. */
  tips?: string[];
}

export const COMPONENT_GROUPS: { title: string; pages: ComponentPage[] }[] = [
  {
    title: "Page",
    pages: [
      {
        id: "screen",
        title: "Screen",
        text: "Wraps a page and gives it Telegram's background color.",
        tips: [
          "Inside Telegram, use TelegramScreen instead. It follows the user's own Telegram colors.",
        ],
      },
      {
        id: "page-header",
        title: "Page header",
        text: "A photo, a name and details in the middle, like the top of a Telegram profile.",
      },
      {
        id: "action-bar",
        title: "Action bar",
        text: "A row of icon buttons, like the ones under the name on a Telegram profile.",
      },
      {
        id: "tabs",
        title: "Tabs",
        text: "Telegram's pill-shaped switch between views.",
        tips: ['On a card, use variant="muted" on TabsList.'],
      },
      {
        id: "floating-bar",
        title: "Floating bar",
        text: "A glass bar that stays at the bottom, for a running total.",
        tips: [
          "Set offset to lift it above a button or the keyboard. useKeyboardHeight() gives you the keyboard's height.",
        ],
      },
      {
        id: "separator",
        title: "Separator",
        text: "A hairline between two things. Rows draw their own.",
      },
    ],
  },
  {
    title: "Lists",
    pages: [
      {
        id: "section",
        title: "Section",
        text: "A rounded card for rows, with an optional header and footer.",
      },
      {
        id: "cell",
        title: "Cell",
        text: "One row in a list. Most Telegram screens are made of these.",
        tips: [
          'To make a row tappable, pass render={<button type="button" />}. For a link, pass an <a>. For a switch or checkbox, pass a <label>.',
          "In a virtualized list, pass separator={index > 0}, because every row has its own wrapper.",
        ],
      },
      {
        id: "icon-tile",
        title: "Icon tile",
        text: "The colored icon squares from Telegram's settings.",
      },
      {
        id: "emoji-tile",
        title: "Emoji tile",
        text: "An emoji on a rounded square, as big as an avatar.",
      },
      {
        id: "avatar",
        title: "Avatar",
        text: "A photo, or initials on a color. Can be stacked or carry a badge.",
        tips: [
          "Pass a fixed seed, such as the user's id, so a person always gets the same color.",
        ],
      },
      {
        id: "accordion",
        title: "Accordion",
        text: "Rows that open to show more.",
      },
      {
        id: "swipe-actions",
        title: "Swipe actions",
        text: "Swipe a row to the left to show its buttons.",
        tips: [
          "Keyboard and screen reader users reach the buttons without swiping.",
        ],
      },
      {
        id: "tile",
        title: "Tile",
        text: "A grid of small squares to pick from.",
      },
    ],
  },
  {
    title: "Controls",
    pages: [
      {
        id: "button",
        title: "Button",
        text: "The main button, its quieter versions, and glass icon buttons.",
        tips: [
          "loading shows a spinner and blocks taps. Keep the label, because it names the button.",
          "For links, put buttonVariants() on an <a>.",
        ],
      },
      { id: "switch", title: "Switch", text: "The iOS on and off switch." },
      {
        id: "checkbox",
        title: "Checkbox",
        text: "Pick any number of things.",
      },
      {
        id: "radio-group",
        title: "Radio group",
        text: "Pick one thing from a list of rows.",
      },
      {
        id: "option-card",
        title: "Option card",
        text: "Pick one thing from a few cards, side by side.",
      },
      {
        id: "chip-group",
        title: "Chip group",
        text: "Small pills for filters.",
        tips: [
          "Set value on ChipGroup, not pressed on each Chip.",
          "ChipButton looks the same, but opens something instead of turning on.",
        ],
      },
      {
        id: "select",
        title: "Select",
        text: "Opens a menu to pick one option. Works as a row.",
        tips: ["The trigger needs its own aria-label."],
      },
      {
        id: "stepper",
        title: "Stepper",
        text: "Plus and minus buttons for small numbers.",
      },
      { id: "slider", title: "Slider", text: "Drag to set a number." },
    ],
  },
  {
    title: "Inputs",
    pages: [
      {
        id: "input",
        title: "Input",
        text: "Text field, notes field and search field.",
        tips: [
          "Input and Textarea have no border. Put them in a Cell with render={<label />}.",
        ],
      },
      {
        id: "amount-input",
        title: "Amount input",
        text: "A large field for money.",
        tips: [
          "The value is text, so 0.10 stays 0.10 while typing. Turn it into a number when you save.",
          "Set decimals={0} for currencies like yen.",
        ],
      },
      {
        id: "number-pad",
        title: "Number pad",
        text: "Keys for an amount, always in view.",
        tips: [
          'Give the amount input inputMode="none", so the phone does not open its own keyboard too.',
          "Hide it while another field has the focus.",
        ],
      },
      {
        id: "date-input",
        title: "Date input",
        text: "Shows a date or time your way and opens the phone's own picker.",
      },
      {
        id: "emoji-grid",
        title: "Emoji grid",
        text: "Pick one emoji from a short list.",
      },
    ],
  },
  {
    title: "Popups",
    pages: [
      {
        id: "drawer",
        title: "Drawer",
        text: "A sheet that slides up and can be dragged away.",
        tips: [
          "Inside Telegram, use TelegramDrawer. It also closes with Telegram's Back button.",
          "Remove it from the page in onOpenChangeComplete, not onOpenChange, or it disappears without sliding down.",
        ],
      },
      {
        id: "alert-dialog",
        title: "Alert dialog",
        text: "Asks before something that cannot be undone.",
      },
      {
        id: "dropdown-menu",
        title: "Dropdown menu",
        text: "A glass menu of actions.",
      },
      {
        id: "popover",
        title: "Popover",
        text: "A small bubble with an explanation.",
      },
      {
        id: "snackbar",
        title: "Snackbar",
        text: "A short message that goes away on its own.",
        tips: [
          "useSnackbar() only works inside SnackbarProvider. One around the whole app is enough.",
        ],
      },
    ],
  },
  {
    title: "Status",
    pages: [
      {
        id: "badge",
        title: "Badge",
        text: "A count, or a small colored label.",
      },
      {
        id: "banner",
        title: "Banner",
        text: "A notice inside a card, with an optional close button.",
      },
      { id: "quote", title: "Quote", text: "Telegram's quote block." },
      {
        id: "empty",
        title: "Empty",
        text: "What to show when there is nothing yet.",
      },
      {
        id: "steps",
        title: "Steps",
        text: "How far along you are in a form.",
        tips: ["current counts from 0."],
      },
      {
        id: "timeline",
        title: "Timeline",
        text: "Explains what happens next, from top to bottom.",
      },
      {
        id: "progress",
        title: "Progress",
        text: "A bar for work with a known end.",
      },
      {
        id: "skeleton",
        title: "Skeleton",
        text: "Gray shapes while content loads.",
      },
      {
        id: "spinner",
        title: "Spinner",
        text: "For a short wait of unknown length.",
      },
    ],
  },
  {
    title: "Data",
    pages: [
      {
        id: "bar-chart",
        title: "Bar chart",
        text: "Bars you can tap for their value.",
        tips: ['Set orientation="vertical" for days or months.'],
      },
      {
        id: "split-bar",
        title: "Split bar",
        text: "Shows the parts of a whole. Even a tiny part stays visible.",
      },
      {
        id: "code-block",
        title: "Code block",
        text: "Commands and tokens that are easy to select.",
      },
    ],
  },
];

export const COMPONENTS = COMPONENT_GROUPS.flatMap(({ pages }) => pages);
