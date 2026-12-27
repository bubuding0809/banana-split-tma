import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { cn } from "@/utils/cn";

export interface CoinCurrency {
  code: string;
  name: string;
  flagEmoji: string;
  countryCode: string;
}

const SIZE = 96;
const FACE =
  "absolute inset-0 rounded-full ring-4 ring-[#ffd60a] [backface-visibility:hidden]";

interface CurrencyCoinProps {
  from: CoinCurrency;
  to: CoinCurrency;
  /** Keeps spinning until then, and lands with `to` up. */
  done: boolean;
}

/** One coin with a currency on each side. */
const CurrencyCoin = ({ from, to, done }: CurrencyCoinProps) => (
  <div aria-hidden className="perspective-normal relative">
    <div
      className={cn(
        "transform-3d relative size-24",
        done
          ? "motion-safe:animate-coin-land transform-[rotateY(180deg)]"
          : "motion-safe:animate-coin-spin"
      )}
    >
      <div className={FACE}>
        <CurrencyFlag {...from} size={SIZE} />
      </div>
      <div className={cn(FACE, "transform-[rotateY(180deg)]")}>
        <CurrencyFlag {...to} size={SIZE} />
      </div>
    </div>
    <div
      className={cn(
        "bg-foreground/15 mx-auto mt-3 h-1.5 w-16 rounded-full blur-[2px]",
        done && "motion-safe:animate-coin-shadow"
      )}
    />
  </div>
);

export default CurrencyCoin;
