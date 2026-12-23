import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Pencil } from "lucide-react";
import {
  Cell,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import type { PaymentDirection } from "../Payment/recordPayment";

interface DifferentAmountCellProps {
  chatId: number;
  direction: PaymentDirection;
  counterpartyId: number;
  amount: number;
  currency: string;
}

/**
 * Opens the record-payment form prefilled with the current counterparty and
 * balance, so the user can adjust the amount before submitting instead of
 * being locked into the exact "You owe" / "owes you" figure.
 */
export function DifferentAmountCell({
  chatId,
  direction,
  counterpartyId,
  amount,
  currency,
}: DifferentAmountCellProps) {
  const navigate = useNavigate();
  const handleClick = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    navigate({
      to: "/chat/$chatId/record-payment",
      params: { chatId: chatId.toString() },
      search: {
        prevTab: "balance",
        currentFormStep: 0,
        direction,
        counterpartyId,
        amount,
        currency,
        title: "💸 Record payment",
      },
    });
  };
  return (
    <Cell render={<button type="button" onClick={handleClick} />}>
      <CellMedia className="text-primary">
        <Pencil strokeWidth={1.8} />
      </CellMedia>
      <CellContent>
        <CellTitle>
          {direction === "paid"
            ? "Pay a different amount"
            : "Received a different amount"}
        </CellTitle>
      </CellContent>
      <CellChevron />
    </Cell>
  );
}

export default DifferentAmountCell;
