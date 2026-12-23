import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { Copy, Key, Plus } from "lucide-react";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { CodeBlock } from "@repo/ui/components/code-block";
import { DrawerBody } from "@repo/ui/components/drawer";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import TokenNameSheet from "./TokenNameSheet";

interface DeveloperSubPageProps {
  chatId: number;
}

interface ListedToken {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
}

const getAgentPrompt = (
  token: string
) => `Hey agent, please install and configure the Banana Split CLI for this project:
1. Run \`npm install -g @banananasplitz/cli\`
2. Run \`banana login --api-key ${token}\`
3. Install the skill by evaluating \`banana install-skill\`, extracting the \`skill_path\` from the JSON, and copying that directory into your skills folder.
4. Confirm you can read the skill, then run \`banana list-expenses\` to verify the connection.`;

export default function DeveloperSubPage({ chatId }: DeveloperSubPageProps) {
  const navigate = useNavigate();
  const tUser = useSignal(initData.user);
  const isPrivate = (tUser?.id ?? 0) === chatId;
  const trpcUtils = trpc.useUtils();
  const { show: showSnackbar } = useSnackbar();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ListedToken | null>(null);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [newKeyOpen, setNewKeyOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Use the right query family for chat vs user. Both called unconditionally
  // (Rules of Hooks); enabled flag controls which actually fires.
  const chatTokensQ = trpc.apiKey.listTokens.useQuery(
    { chatId },
    { enabled: !isPrivate }
  );
  const userTokensQ = trpc.apiKey.listUserTokens.useQuery(undefined, {
    enabled: isPrivate,
  });
  const tokens: ListedToken[] = useMemo(() => {
    const raw = (isPrivate ? userTokensQ.data : chatTokensQ.data) ?? [];
    return raw.map((t) => ({
      id: t.id,
      name: t.name,
      keyPrefix: t.keyPrefix,
      createdAt: t.createdAt,
    }));
  }, [isPrivate, userTokensQ.data, chatTokensQ.data]);
  const tokensPending = isPrivate
    ? userTokensQ.isPending
    : chatTokensQ.isPending;

  const generateChat = trpc.apiKey.generateToken.useMutation();
  const generateUser = trpc.apiKey.generateUserToken.useMutation();
  const renameChat = trpc.apiKey.renameToken.useMutation();
  const renameUser = trpc.apiKey.renameUserToken.useMutation();
  const revokeChat = trpc.apiKey.revokeToken.useMutation();
  const revokeUser = trpc.apiKey.revokeUserToken.useMutation();

  const invalidate = useCallback(
    () =>
      isPrivate
        ? trpcUtils.apiKey.listUserTokens.invalidate()
        : trpcUtils.apiKey.listTokens.invalidate({ chatId }),
    [isPrivate, chatId, trpcUtils]
  );

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const copy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        console.error("Failed to copy to clipboard:", err);
        hapticFeedback.notificationOccurred("error");
        showSnackbar({ title: "Couldn't copy it. Please try again." });
        return;
      }
      hapticFeedback.impactOccurred("light");
      showSnackbar({
        title: label,
        description: "Paste it where you need it.",
        timeout: 3000,
      });
    },
    [showSnackbar]
  );

  const handleCreate = useCallback(
    async (name: string) => {
      setBusy(true);
      try {
        const result = isPrivate
          ? await generateUser.mutateAsync({ name })
          : await generateChat.mutateAsync({ chatId, name });
        setNewRawKey(result.rawKey);
        setNewKeyOpen(true);
        await invalidate();
        hapticFeedback.notificationOccurred("success");
      } catch (err) {
        console.error("Failed to create token:", err);
        hapticFeedback.notificationOccurred("error");
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [chatId, isPrivate, generateChat, generateUser, invalidate]
  );

  const handleRename = useCallback(
    async (name: string) => {
      if (!editing) return;
      setBusy(true);
      try {
        if (isPrivate) {
          await renameUser.mutateAsync({ tokenId: editing.id, name });
        } else {
          await renameChat.mutateAsync({ chatId, tokenId: editing.id, name });
        }
        await invalidate();
        hapticFeedback.notificationOccurred("success");
      } catch (err) {
        console.error("Failed to rename token:", err);
        hapticFeedback.notificationOccurred("error");
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [editing, isPrivate, chatId, renameChat, renameUser, invalidate]
  );

  const handleRevoke = useCallback(async () => {
    if (!editing) return;
    setBusy(true);
    try {
      if (isPrivate) {
        await revokeUser.mutateAsync({ tokenId: editing.id });
      } else {
        await revokeChat.mutateAsync({ chatId, tokenId: editing.id });
      }
      await invalidate();
      setEditing(null);
      hapticFeedback.notificationOccurred("success");
    } catch (err) {
      console.error("Failed to revoke token:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't revoke it. Please try again." });
    } finally {
      setBusy(false);
    }
  }, [
    editing,
    isPrivate,
    chatId,
    revokeChat,
    revokeUser,
    invalidate,
    showSnackbar,
  ]);

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>API access</SectionHeader>
        <SectionContent>
          <ActionRow icon={<Plus />} onClick={() => setCreateOpen(true)}>
            Generate new token
          </ActionRow>

          {tokensPending
            ? Array.from({ length: 2 }).map((_, i) => (
                <Cell key={`skeleton-${i}`}>
                  <KeyMedia />
                  <CellContent className="gap-2 py-1">
                    <Skeleton className="w-28" />
                    <Skeleton className="h-3 w-48" />
                  </CellContent>
                  <CellChevron />
                </Cell>
              ))
            : tokens.map((t) => (
                <Cell
                  key={t.id}
                  render={
                    <button type="button" onClick={() => setEditing(t)} />
                  }
                >
                  <KeyMedia />
                  <CellContent>
                    <CellTitle>{t.name}</CellTitle>
                    <CellCaption>
                      Created {new Date(t.createdAt).toLocaleDateString()} ·{" "}
                      <span className="whitespace-nowrap">{t.keyPrefix}…</span>
                    </CellCaption>
                  </CellContent>
                  <CellChevron />
                </Cell>
              ))}
        </SectionContent>
        <SectionFooter>
          Tokens let the CLI and agents act on your behalf. Revoke anything you
          don&apos;t recognize.
        </SectionFooter>
      </Section>

      <TokenNameSheet
        mode="create"
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreate}
        busy={busy}
      />
      <TokenNameSheet
        mode="edit"
        open={!!editing}
        initialName={editing?.name ?? ""}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={handleRename}
        onRevoke={handleRevoke}
        busy={busy}
      />

      <TelegramDrawer
        open={newKeyOpen}
        onOpenChange={setNewKeyOpen}
        // The key stays on screen while the drawer slides down.
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setNewRawKey(null);
        }}
        title="New token"
      >
        <DrawerBody>
          {newRawKey && <NewToken rawKey={newRawKey} onCopy={copy} />}
        </DrawerBody>
      </TelegramDrawer>
    </TelegramScreen>
  );
}

function KeyMedia() {
  return (
    <CellMedia>
      <IconTile color="red">
        <Key />
      </IconTile>
    </CellMedia>
  );
}

interface ActionRowProps {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
}

function ActionRow({ icon, children, onClick }: ActionRowProps) {
  return (
    <Cell tone="primary" render={<button type="button" onClick={onClick} />}>
      <CellMedia>{icon}</CellMedia>
      <CellContent>
        <CellTitle>{children}</CellTitle>
      </CellContent>
    </Cell>
  );
}

interface NewTokenProps {
  rawKey: string;
  onCopy: (text: string, label: string) => void;
}

function NewToken({ rawKey, onCopy }: NewTokenProps) {
  const agentPrompt = getAgentPrompt(rawKey);

  return (
    <>
      <Section>
        <SectionHeader>Your token</SectionHeader>
        <SectionContent>
          <CodeBlock>{rawKey}</CodeBlock>
          <ActionRow
            icon={<Copy strokeWidth={1.8} />}
            onClick={() => onCopy(rawKey, "Token copied")}
          >
            Copy token
          </ActionRow>
        </SectionContent>
        <SectionFooter>
          Copy this key now — you won&apos;t see it again.
        </SectionFooter>
      </Section>

      <Section className="mb-0">
        <SectionHeader>Set up an agent</SectionHeader>
        <SectionContent>
          <CodeBlock>{agentPrompt}</CodeBlock>
          <ActionRow
            icon={<Copy strokeWidth={1.8} />}
            onClick={() => onCopy(agentPrompt, "Agent setup prompt copied")}
          >
            Copy agent setup prompt
          </ActionRow>
        </SectionContent>
        <SectionFooter>
          Paste into Claude or ChatGPT and it&apos;ll wire up the CLI for you.
        </SectionFooter>
      </Section>
    </>
  );
}
