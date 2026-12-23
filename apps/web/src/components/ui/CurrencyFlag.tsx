import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import { getFlagUrl } from "@/utils/emoji";

interface CurrencyFlagProps {
  countryCode: string;
  flagEmoji: string;
  size?: number;
}

/** A round flag. Shows the emoji until the image has loaded. */
const CurrencyFlag = ({ countryCode, flagEmoji, size }: CurrencyFlagProps) => (
  <Avatar size={size} aria-hidden>
    <AvatarImage src={getFlagUrl(countryCode)} alt="" />
    <AvatarFallback className="bg-none text-[calc(var(--avatar-size)*0.8)]">
      {flagEmoji}
    </AvatarFallback>
  </Avatar>
);

export default CurrencyFlag;
