import { useCallback, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { CircleX, Phone } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useRequestContact } from "@/hooks";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import BaseCurrencyField from "./BaseCurrencyField";

interface AccountSubPageProps {
  chatId: number;
}

export default function AccountSubPage({ chatId }: AccountSubPageProps) {
  const navigate = useNavigate();
  const tUser = useSignal(initData.user);
  const userId = tUser?.id ?? 0;
  const { requestContactInfo, isSupported } = useRequestContact();
  const [busy, setBusy] = useState(false);

  const trpcUtils = trpc.useUtils();
  const { data: userData, isPending: userPending } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId !== 0 }
  );
  const updateUser = trpc.user.updateUser.useMutation({
    onMutate: ({ phoneNumber }) => {
      trpcUtils.user.getUser.setData({ userId }, (prev) =>
        prev ? { ...prev, phoneNumber: phoneNumber ?? prev.phoneNumber } : prev
      );
    },
    onSuccess: () => trpcUtils.user.getUser.invalidate({ userId }),
  });

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const onAddPhone = useCallback(async () => {
    if (!isSupported) return;
    try {
      setBusy(true);
      const phone = await requestContactInfo();
      if (phone && userId) {
        await updateUser.mutateAsync({ userId, phoneNumber: phone });
        hapticFeedback.notificationOccurred("success");
      }
    } catch (err) {
      console.error("Failed to add phone:", err);
      hapticFeedback.notificationOccurred("error");
    } finally {
      setBusy(false);
    }
  }, [isSupported, requestContactInfo, userId, updateUser]);

  const onRemovePhone = useCallback(async () => {
    try {
      setBusy(true);
      await updateUser.mutateAsync({ userId, phoneNumber: null });
      hapticFeedback.notificationOccurred("success");
    } catch (err) {
      console.error("Failed to remove phone:", err);
      hapticFeedback.notificationOccurred("error");
    } finally {
      setBusy(false);
    }
  }, [userId, updateUser]);

  const fullName = [tUser?.firstName, tUser?.lastName]
    .filter(Boolean)
    .join(" ");

  const canAddPhone = !userPending && !userData?.phoneNumber;

  return (
    <TelegramScreen className="pb-8">
      <PageHeader>
        <PageHeaderMedia>
          <Avatar size={100}>
            {tUser?.photoUrl && <AvatarImage src={tUser.photoUrl} alt="" />}
            <AvatarFallback seed={String(userId)}>
              {(tUser?.firstName?.[0] ?? "?").toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </PageHeaderMedia>
        <PageHeaderTitle>{fullName || "You"}</PageHeaderTitle>
        {tUser?.username && (
          <PageHeaderDescription>@{tUser.username}</PageHeaderDescription>
        )}
      </PageHeader>

      <Section>
        <SectionHeader>Contact</SectionHeader>
        <SectionContent>
          <Cell
            render={
              canAddPhone ? (
                <button type="button" onClick={onAddPhone} />
              ) : undefined
            }
          >
            <CellMedia>
              <IconTile color="green">
                <Phone fill="currentColor" strokeWidth={0} />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Phone</CellTitle>
            </CellContent>
            <CellAction>
              {userPending ? (
                <Skeleton className="w-28" />
              ) : (
                userData?.phoneNumber || "Add"
              )}
            </CellAction>
            {canAddPhone && <CellChevron />}
          </Cell>
          {userData?.phoneNumber && (
            <Cell
              tone="destructive"
              render={
                <button type="button" disabled={busy} onClick={onRemovePhone} />
              }
            >
              <CellMedia>
                <CircleX strokeWidth={1.8} />
              </CellMedia>
              <CellContent>
                <CellTitle>
                  {busy ? "Removing…" : "Remove phone number"}
                </CellTitle>
              </CellContent>
            </Cell>
          )}
        </SectionContent>
        <SectionFooter>
          Used to generate a PayNow QR when someone settles up with you.
        </SectionFooter>
      </Section>

      {userId !== 0 && userData?.baseCurrency && (
        <BaseCurrencyField
          userId={userId}
          currentBaseCurrency={userData.baseCurrency}
        />
      )}

      {!isSupported && !userData?.phoneNumber && (
        <Section>
          <SectionContent>
            <Cell>
              <CellContent>
                <CellTitle wrap className="text-callout text-muted-foreground">
                  Phone number sharing is not supported in this version of
                  Telegram.
                </CellTitle>
              </CellContent>
            </Cell>
          </SectionContent>
        </Section>
      )}
    </TelegramScreen>
  );
}
