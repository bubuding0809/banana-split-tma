import { useEffect } from "react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Section, SectionContent } from "@repo/ui/components/section";
import { preloadBanana } from "@repo/wrapped/Banana";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import SimplifyPicture from "./SimplifyPicture";

interface SimplifyDebtsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  /** How many there are in this group, when simplifying makes them fewer. */
  payments?: { all: number; simplified: number };
  /** It changes nothing yet, but can once there are more debts. */
  isForLater?: boolean;
  /** Only to see what it is: nothing is turned on. */
  onlyLooks?: boolean;
}

/** Shows what simplifying means, before it is turned on for the group. */
const SimplifyDebtsDrawer = ({
  open,
  onOpenChange,
  onConfirm,
  payments,
  isForLater = false,
  onlyLooks = false,
}: SimplifyDebtsDrawerProps) => {
  useEffect(() => {
    if (open) preloadBanana("loving-it");
  }, [open]);

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Simplify debts"
    >
      <DrawerBody>
        <Section className="mb-4">
          <SectionContent>
            <SimplifyPicture />
          </SectionContent>
        </Section>
        <p className="text-callout text-muted-foreground mx-8 mb-1 text-balance text-center">
          {payments
            ? `In this group, ${payments.all} payments become ${payments.simplified}. It changes for everyone, and`
            : isForLater
              ? "It changes nothing right now. As debts add up, the whole group gets fewer payments, and"
              : "Fewer payments for the whole group, and"}{" "}
          everyone still ends up with the same total. You can turn it off again.
        </p>
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={() => {
            if (!onlyLooks) onConfirm();
            onOpenChange(false);
          }}
        >
          {onlyLooks ? "Got it" : "Simplify debts"}
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default SimplifyDebtsDrawer;
