import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { router } from "@/test/routerMock";
import { backButton, mainButton, secondaryButton } from "@/test/telegramSdk";
import { trpcMock } from "@/test/trpcMock";
import { saveFormDraft } from "@/utils/formDraft";
import RecordPaymentPage from "./RecordPaymentPage";
import { paymentDraftKey } from "./useSavePayment";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

vi.mock("@tanstack/react-router", () => import("@/test/routerMock"));

const members = [
  { id: 1, firstName: "Robin", username: "robin" },
  { id: 2, firstName: "Alex", lastName: "Carter", username: null },
  { id: 3, firstName: "Sam", lastName: "Wilson", username: "sam" },
];
const show = (search: Record<string, unknown> = {}) => {
  router.search = { prevTab: "balance", currentFormStep: 0, ...search };
  return render(
    <SnackbarProvider>
      <RecordPaymentPage chatId={-100} />
    </SnackbarProvider>
  );
};
const tapMain = () => act(async () => mainButton.tap());
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("RecordPaymentPage", () => {
  beforeEach(() => {
    trpcMock.queries["chat.getChat"] = { baseCurrency: "SGD", threadId: null };
    trpcMock.queries["chat.getMembers"] = members;
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    trpcMock.reset();
    sessionStorage.clear();
    for (const button of [mainButton, secondaryButton, backButton])
      button.reset();
  });

  it("records what someone paid me", async () => {
    const create = trpcMock.onMutation("settlement.createSettlement");
    show();
    await tapMain();
    // One thing at a time, from the top.
    expect(screen.getByRole("alert").textContent).toBe("How much was it?");
    type("Amount", "25.50");
    expect(screen.getByRole("alert").textContent).toBe(
      "Give me a word or two!"
    );
    type("Description", "Tickets");
    await tapMain();

    expect(screen.getByText("Paid to?")).toBeDefined();
    await tapMain();
    expect(await screen.findByText("Pick someone first!")).toBeDefined();
    expect(create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("tab", { name: "I received" }));
    expect(screen.getByText("Received from?")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: /@sam/ }));
    expect(mainButton.params.text).toBe("Record payment");
    await tapMain();
    await waitFor(() => expect(router.leave).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        senderId: 3,
        receiverId: 1,
        amount: 25.5,
        currency: "SGD",
        description: "Tickets",
        notificationKind: "payment",
      })
    );
    expect(sessionStorage.length).toBe(0);
  });

  it("starts from a balance", async () => {
    show({ counterpartyId: 2, amount: 12, currency: "JPY", direction: "paid" });
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe(
      "12.00"
    );
    type("Description", "Ramen");
    await tapMain();
    expect(
      screen
        .getByRole("radio", { name: /Alex Carter/ })
        .getAttribute("aria-checked")
    ).toBe("true");
  });

  it("picks the only other member", async () => {
    trpcMock.queries["chat.getMembers"] = members.slice(0, 2);
    show({ currentFormStep: 1 });
    await waitFor(() =>
      expect(screen.getByRole("radio").getAttribute("aria-checked")).toBe(
        "true"
      )
    );
  });

  it("opens again with what could not be saved, under the same ID", async () => {
    const retry = "6f9f1c1e-6a52-4a39-9d0c-0d7a5f6f3b11";
    const create = trpcMock.onMutation("settlement.createSettlement");
    saveFormDraft(paymentDraftKey(-100, retry), {
      amount: "8.00",
      currency: "SGD",
      description: "Coffee",
      date: "2026-12-05",
      direction: "paid",
      counterpartyId: "2",
    });
    show({ retry });
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe(
      "8.00"
    );
    cleanup();
    show({ retry, currentFormStep: 1 });
    // The second tap comes before the page is gone.
    await tapMain();
    await tapMain();
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ id: retry, amount: 8, receiverId: 2 })
    );
    expect(sessionStorage.length).toBe(0);
  });
});
