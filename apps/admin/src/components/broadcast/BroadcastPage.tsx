import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { trpcReact } from "../../utils/trpc";
import { useUsers } from "@/hooks/useUsers";
import { MessageComposer } from "./MessageComposer";
import { TelegramPreview } from "./TelegramPreview";
import { AudienceBar } from "./AudienceBar";
import { BroadcastButton } from "./BroadcastButton";
import { ConfirmBroadcastDialog } from "./ConfirmBroadcastDialog";
import { BroadcastResultsDialog } from "./BroadcastResultsDialog";
import { AttachmentPicker, type Attachment } from "./AttachmentPicker";
import { NewHomeDialog } from "./NewHomeDialog";
import type { TargetMode } from "./AudiencePopover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { broadcastWithMedia } from "@/lib/broadcastWithMedia";
import type {
  BroadcastFailure,
  BroadcastResult,
  BroadcastSuccess,
} from "@dko/trpc";

export function BroadcastPage() {
  const [message, setMessage] = useState("");
  const [targetMode, setTargetMode] = useState<TargetMode>("all");
  const [selectedUserIds, setSelectedUserIds] = useState<bigint[]>([]);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successes, setSuccesses] = useState<BroadcastSuccess[]>([]);
  const [failures, setFailures] = useState<BroadcastFailure[]>([]);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [newHomeOpen, setNewHomeOpen] = useState(false);

  const { users } = useUsers();
  const broadcastText = trpcReact.admin.broadcastMessage.useMutation();

  const recipientCount =
    targetMode === "all" ? users.length : selectedUserIds.length;

  const disabledReason = useMemo(() => {
    if (!message.trim() && !attachment) {
      return "Write a message or attach media to enable broadcast.";
    }
    if (targetMode === "specific" && selectedUserIds.length === 0) {
      return "Select at least one user.";
    }
    return null;
  }, [message, attachment, targetMode, selectedUserIds]);

  const handleAttach = (next: Attachment) => {
    setAttachment((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return next;
    });
  };

  const handleRemoveAttachment = () => {
    setAttachment((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const runBroadcast = async (
    targetUserIds: number[] | undefined
  ): Promise<BroadcastResult> => {
    return attachment
      ? broadcastWithMedia({
          message,
          targetUserIds,
          file: attachment.file,
        })
      : broadcastText.mutateAsync({ message, targetUserIds });
  };

  const summarizeResult = (result: BroadcastResult) => {
    setSuccesses(result.successes);
    setFailures(result.failures);
    setResultsOpen(true);
    if (result.failCount === 0) {
      const n = result.successCount;
      toast.success(`Sent to ${n} ${n === 1 ? "user" : "users"}.`);
    } else {
      toast.warning(
        `Sent to ${result.successCount}, failed for ${result.failCount}.`
      );
    }
  };

  const handleConfirm = async () => {
    setIsSending(true);
    const targetUserIds =
      targetMode === "specific"
        ? selectedUserIds.map((id) => Number(id))
        : undefined;

    try {
      const result = await runBroadcast(targetUserIds);
      setConfirmOpen(false);
      summarizeResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error(`Broadcast failed — ${msg}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryFailed = async () => {
    const retryIds = failures.map((f) => f.userId);
    if (retryIds.length === 0) return;
    setIsSending(true);
    try {
      const result = await runBroadcast(retryIds);
      summarizeResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error(`Retry failed — ${msg}`);
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isCmdEnter = (e.metaKey || e.ctrlKey) && e.key === "Enter";
      if (isCmdEnter && !disabledReason && !isSending) {
        e.preventDefault();
        setConfirmOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [disabledReason, isSending]);

  return (
    <div className="flex h-full flex-col">
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-6 lg:grid lg:grid-cols-[55fr_45fr] lg:overflow-hidden">
        <div className="flex shrink-0 flex-col gap-3 lg:min-h-0">
          <MessageComposer
            value={message}
            onChange={setMessage}
            disabled={isSending}
          />
          <AttachmentPicker
            attachment={attachment}
            onAttach={handleAttach}
            onRemove={handleRemoveAttachment}
            disabled={isSending}
          />
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            disabled={isSending}
            onClick={() => setNewHomeOpen(true)}
          >
            New home screen message…
          </Button>
        </div>
        <TelegramPreview value={message} attachment={attachment} />
      </main>

      <footer className="bg-background flex flex-col gap-2 border-t px-4 py-3 md:px-6">
        <p
          className={cn(
            "text-muted-foreground text-xs",
            !disabledReason && "max-md:hidden"
          )}
        >
          {disabledReason ?? "Press ⌘↵ / Ctrl↵ to broadcast."}
        </p>
        <div className="flex items-center justify-between gap-2">
          <AudienceBar
            targetMode={targetMode}
            onTargetModeChange={setTargetMode}
            selectedUserIds={selectedUserIds}
            onSelectedUserIdsChange={setSelectedUserIds}
          />
          <BroadcastButton
            disabled={Boolean(disabledReason)}
            isSending={isSending}
            onClick={() => setConfirmOpen(true)}
          />
        </div>
      </footer>

      {newHomeOpen && <NewHomeDialog onClose={() => setNewHomeOpen(false)} />}
      <ConfirmBroadcastDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        recipientCount={recipientCount}
        messageSnippet={message.slice(0, 200)}
        attachment={attachment}
        isSending={isSending}
        onConfirm={handleConfirm}
      />
      <BroadcastResultsDialog
        open={resultsOpen}
        onOpenChange={setResultsOpen}
        successes={successes}
        failures={failures}
        isRetrying={isSending}
        onRetry={handleRetryFailed}
      />
    </div>
  );
}
