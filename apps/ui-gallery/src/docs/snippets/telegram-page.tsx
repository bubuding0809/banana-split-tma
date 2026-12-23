import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody } from "@repo/ui/components/drawer";
import {
  TelegramDrawer,
  TelegramScreen,
  useBackButton,
  useBottomButton,
} from "@repo/ui/telegram";

export const AddExpense = ({
  save,
  goBack,
}: {
  save: () => void;
  goBack: () => void;
}) => {
  const [open, setOpen] = useState(false);
  useBackButton(goBack);
  useBottomButton("main", { text: "Save", onClick: save, variant: "success" });

  return (
    <TelegramScreen>
      <Button onClick={() => setOpen(true)}>Choose category</Button>
      <TelegramDrawer open={open} onOpenChange={setOpen} title="Category">
        <DrawerBody>…</DrawerBody>
      </TelegramDrawer>
    </TelegramScreen>
  );
};
