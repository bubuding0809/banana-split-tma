import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  Cell,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { formatCurrencyWithCode } from "@/utils/financial";
import { balanceTone } from "../Chat/BalanceAmount";
import SpacePicture from "./SpacePicture";
import { isOpen, type MyGroup } from "./useMyGroups";

interface AllGroupsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: MyGroup[];
  currency: string;
}

const AllGroupsDrawer = ({
  open,
  onOpenChange,
  groups,
  currency,
}: AllGroupsDrawerProps) => {
  const navigate = useNavigate();

  const list = (shown: MyGroup[]) => (
    <SectionContent>
      {shown.map((group) => (
        <Cell
          key={group.chatId}
          render={
            <button
              type="button"
              onClick={() => {
                hapticFeedback.selectionChanged.ifAvailable();
                onOpenChange(false);
                void navigate({
                  to: "/chat/$chatId",
                  params: { chatId: String(group.chatId) },
                  search: { title: "" },
                  replace: true,
                });
              }}
            />
          }
        >
          <CellMedia variant="avatar">
            <SpacePicture
              name={group.title}
              photoUrl={getChatPhotoUrl(group.chatId)}
              size={40}
            />
          </CellMedia>
          <CellContent>
            <CellTitle>{group.title}</CellTitle>
            <CellCaption>
              {group.memberCount}{" "}
              {group.memberCount === 1 ? "member" : "members"}
            </CellCaption>
          </CellContent>
          {isOpen(group) && (
            <CellAside>
              <span
                className={cn(
                  "font-medium tabular-nums",
                  balanceTone(group.net)
                )}
              >
                {formatCurrencyWithCode(group.net, currency)}
              </span>
              <span className="text-caption text-muted-foreground">
                {group.net < 0
                  ? "you owe"
                  : group.net > 0
                    ? "you get back"
                    : "evens out"}
              </span>
            </CellAside>
          )}
          <CellChevron />
        </Cell>
      ))}
    </SectionContent>
  );

  const withMoney = groups.filter(isOpen);
  const settled = groups.filter((group) => !isOpen(group));
  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="All groups">
      <DrawerBody>
        {withMoney.length > 0 && <Section>{list(withMoney)}</Section>}
        {settled.length > 0 && (
          <Section>
            <SectionHeader variant="title">All settled</SectionHeader>
            {list(settled)}
          </Section>
        )}
      </DrawerBody>
    </TelegramDrawer>
  );
};

export default AllGroupsDrawer;
