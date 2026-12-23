import type { ReactNode } from "react";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import { assetUrls } from "@/assets/urls";
import TelegramScreen from "./TelegramScreen";

interface MessageScreenProps {
  sticker?: keyof typeof assetUrls;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
}

/** A whole page with one thing to say. */
const MessageScreen = ({
  sticker = "bananaSparklyEyes",
  title,
  description,
  children,
}: MessageScreenProps) => (
  <TelegramScreen className="flex min-h-[80vh] flex-col items-center justify-center">
    <PageHeader>
      <PageHeaderMedia>
        <img
          alt=""
          src={assetUrls[sticker]}
          className="size-36 object-contain"
        />
      </PageHeaderMedia>
      <PageHeaderTitle size="sm">{title}</PageHeaderTitle>
      <PageHeaderDescription>{description}</PageHeaderDescription>
    </PageHeader>
    {children}
  </TelegramScreen>
);

export default MessageScreen;
