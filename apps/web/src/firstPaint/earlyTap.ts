/**
 * The Expense button works before the app has loaded. The tap waits here
 * until the group page can open the form.
 */
declare global {
  interface Window {
    /** When it was tapped. Shared by the script in index.html and the app. */
    expenseTappedAt?: number;
  }
}

/** Later than this, the form would come as a surprise. */
const MAX_WAIT_MS = 15_000;

/**
 * For every click in the page. Any other one means that the form is no longer
 * what they want, also when it is in another group by then.
 */
export const catchEarlyTap = ({ target }: Event) => {
  const button =
    target instanceof Element && target.closest("[data-add-expense]");
  if (button) {
    window.expenseTappedAt = Date.now();
    button.setAttribute("data-tapped", "");
    return;
  }
  delete window.expenseTappedAt;
  document.querySelector("[data-tapped]")?.removeAttribute("data-tapped");
};

/** Whether to open the form. Only says yes once. */
export const takeEarlyTap = () => {
  const at = window.expenseTappedAt;
  delete window.expenseTappedAt;
  return at !== undefined && Date.now() - at < MAX_WAIT_MS;
};
