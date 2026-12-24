import { useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { UserPlus } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellChevron,
  CellContent,
  CellControl,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { trpc } from "@/utils/trpc";
import AddFromContacts from "./AddFromContacts";

interface AddMemberSheetProps {
  chatId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLaunchBot: () => void;
}

const countPeople = (count: number) =>
  count === 1 ? "1 person" : `${count} people`;

export default function AddMemberSheet({
  chatId,
  open,
  onOpenChange,
  onLaunchBot,
}: AddMemberSheetProps) {
  const { show } = useSnackbar();
  const trpcUtils = trpc.useUtils();
  const [picked, setPicked] = useState<string[]>([]);
  const [fromContacts, setFromContacts] = useState(false);

  // Asking Telegram can take a few seconds, and trying again is rarely
  // better, so a failure goes straight to the contacts way.
  const { data: people, isError } = trpc.chat.listAddableMembers.useQuery(
    { chatId },
    { enabled: open, retry: false, refetchOnWindowFocus: false }
  );
  const addMutation = trpc.chat.addTelegramMembers.useMutation();

  // Somebody ticked can have joined on their own since.
  const chosen = (people ?? []).filter(({ id }) => picked.includes(id));

  const handleAdd = async () => {
    hapticFeedback.impactOccurred("medium");
    try {
      const { added } = await addMutation.mutateAsync({
        chatId,
        userIds: chosen.map(({ id }) => Number(id)),
      });
      hapticFeedback.notificationOccurred("success");
      show({
        title: added ? `Added ${countPeople(added)}` : "They're already here",
      });
      setPicked([]);
      onOpenChange(false);
      void trpcUtils.chat.invalidate();
    } catch {
      hapticFeedback.notificationOccurred("error");
      show({ title: "Couldn't add them", description: "Please try again." });
    }
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next && addMutation.isPending) return;
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        setPicked([]);
        setFromContacts(false);
      }}
      title="Add members"
    >
      {fromContacts || isError ? (
        <AddFromContacts
          chatId={chatId}
          onLaunchBot={() => {
            onLaunchBot();
            onOpenChange(false);
          }}
        />
      ) : (
        <>
          <DrawerBody>
            <Section>
              <SectionHeader>In this Telegram group</SectionHeader>
              <SectionContent>
                {!people ? (
                  Array.from({ length: 3 }, (_, i) => (
                    <Cell key={i}>
                      <CellMedia variant="avatar">
                        <Skeleton className="size-10 rounded-full" />
                      </CellMedia>
                      <CellContent className="gap-2 py-1">
                        <Skeleton className="w-32" />
                        <Skeleton className="w-20" />
                      </CellContent>
                    </Cell>
                  ))
                ) : people.length === 0 ? (
                  <Cell>
                    <CellContent>
                      <CellTitle>Everyone&apos;s here already 🎉</CellTitle>
                      <CellDescription>
                        All the people in this Telegram group are on Banana.
                      </CellDescription>
                    </CellContent>
                  </Cell>
                ) : (
                  people.map(({ id, firstName, lastName, username }) => (
                    <Cell
                      key={id}
                      render={<label className="cursor-pointer" />}
                    >
                      <CellControl>
                        <Checkbox
                          checked={picked.includes(id)}
                          disabled={addMutation.isPending}
                          onCheckedChange={(checked) => {
                            hapticFeedback.selectionChanged();
                            setPicked((ids) =>
                              checked
                                ? [...ids, id]
                                : ids.filter((other) => other !== id)
                            );
                          }}
                        />
                      </CellControl>
                      <CellMedia variant="avatar">
                        <MemberAvatar userId={Number(id)} />
                      </CellMedia>
                      <CellContent>
                        <CellTitle>
                          {[firstName, lastName].filter(Boolean).join(" ")}
                        </CellTitle>
                        <CellDescription className="truncate">
                          {username ? `@${username}` : "no username"}
                        </CellDescription>
                      </CellContent>
                    </Cell>
                  ))
                )}
              </SectionContent>
              {people?.length !== 0 && (
                <SectionFooter>
                  {people
                    ? "They're in the group but not on Banana yet. They don't need to open the app."
                    : "Asking Telegram who's in the group. This can take a few seconds."}
                </SectionFooter>
              )}
            </Section>
            <Section>
              <SectionContent>
                <Cell
                  tone="primary"
                  render={
                    <button
                      type="button"
                      disabled={addMutation.isPending}
                      onClick={() => {
                        hapticFeedback.impactOccurred("light");
                        setFromContacts(true);
                      }}
                    />
                  }
                >
                  <CellMedia>
                    <UserPlus />
                  </CellMedia>
                  <CellContent>
                    <CellTitle>Add someone from your contacts</CellTitle>
                  </CellContent>
                  <CellChevron />
                </Cell>
              </SectionContent>
            </Section>
          </DrawerBody>
          {people && people.length > 0 && (
            <DrawerFooter>
              <Button
                disabled={chosen.length === 0}
                loading={addMutation.isPending}
                onClick={handleAdd}
              >
                {chosen.length > 0
                  ? `Add ${countPeople(chosen.length)}`
                  : "Add"}
              </Button>
            </DrawerFooter>
          )}
        </>
      )}
    </TelegramDrawer>
  );
}
