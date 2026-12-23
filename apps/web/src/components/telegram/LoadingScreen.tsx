import type { ReactNode } from "react";
import { Spinner } from "@repo/ui/components/spinner";
import TelegramScreen from "./TelegramScreen";

const LoadingScreen = ({ children }: { children: ReactNode }) => (
  <TelegramScreen className="flex h-[80vh] flex-col items-center justify-center gap-2.5">
    <Spinner aria-hidden className="size-9" />
    <p role="status" className="text-footnote text-muted-foreground">
      {children}
    </p>
  </TelegramScreen>
);

export default LoadingScreen;
