import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import CategoryPickerSheet from "./CategoryPickerSheet";
import { setPendingCategory } from "./pendingCategories";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcCache"));
vi.mock("@/components/telegram/TelegramDrawer", async () => {
  const { Drawer, DrawerContent } = await import("@repo/ui/components/drawer");
  return {
    default: ({ children }: { children: React.ReactNode }) => (
      <Drawer open>
        <DrawerContent>{children}</DrawerContent>
      </Drawer>
    ),
  };
});

const gym = { id: "chat:gym", emoji: "🏋️", title: "Gym" };

it("does not let you pick a category the server does not know yet", async () => {
  setPendingCategory(gym.id, { chatId: -1, row: gym });
  const onSelect = vi.fn();
  render(
    <CategoryPickerSheet
      open
      onOpenChange={vi.fn()}
      categories={[
        { id: "base:food", emoji: "🍜", title: "Food", kind: "base" },
        { ...gym, kind: "custom" },
      ]}
      selectedId={null}
      onSelect={onSelect}
      onCreate={vi.fn()}
      onOrganize={vi.fn()}
    />
  );
  const tile = await screen.findByRole("button", { name: /Gym/ });
  expect(screen.getByLabelText("Saving")).toBeTruthy();
  fireEvent.click(tile);
  expect(onSelect).not.toHaveBeenCalled();

  act(() => setPendingCategory(gym.id, undefined));
  expect(screen.queryByLabelText("Saving")).toBeNull();
  fireEvent.click(tile);
  expect(onSelect).toHaveBeenCalledWith(gym.id);
});
