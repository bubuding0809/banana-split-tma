import { useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Cell } from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";

export interface TokenNameSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialName?: string;
  onSubmit: (name: string) => Promise<void> | void;
  onRevoke?: () => void; // edit mode only
  busy?: boolean;
}

const MAX_LEN = 40;

export default function TokenNameSheet({
  open,
  onOpenChange,
  mode,
  initialName = "",
  onSubmit,
  onRevoke,
  busy,
}: TokenNameSheetProps) {
  const [name, setName] = useState(initialName);
  const [askingRevoke, setAskingRevoke] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset the field whenever the sheet (re)opens with a different prefill.
  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0 && trimmed.length <= MAX_LEN && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await onSubmit(trimmed);
      onOpenChange(false);
    } catch {
      // Parent already handled the error (haptic, log). Keep the sheet open
      // so the user can retry without re-entering the name.
    }
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      // Focusing while the drawer still moves makes iOS over-scroll it.
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) inputRef.current?.focus({ preventScroll: true });
      }}
      title={mode === "create" ? "New API token" : "Edit token"}
    >
      <DrawerBody>
        <Section className="mb-0">
          <SectionHeader>Token name</SectionHeader>
          <SectionContent>
            <Cell render={<label />}>
              <Input
                ref={inputRef}
                aria-label="Token name"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, MAX_LEN))}
                placeholder="e.g., CLI on Macbook"
              />
            </Cell>
          </SectionContent>
          <SectionFooter>
            Give it a name so you can tell it apart from your other tokens.{" "}
            {trimmed.length}/{MAX_LEN}
          </SectionFooter>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button disabled={!canSubmit} onClick={submit}>
          {mode === "create" ? "Create" : "Save"}
        </Button>
        {mode === "edit" && onRevoke && (
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => setAskingRevoke(true)}
            disabled={busy}
          >
            Revoke token
          </Button>
        )}
      </DrawerFooter>
      <ConfirmDialog
        open={askingRevoke}
        onOpenChange={setAskingRevoke}
        title="Revoke this token?"
        description="Anything using it will lose access immediately."
        action="Revoke"
        destructive
        onConfirm={() => onRevoke?.()}
      />
    </TelegramDrawer>
  );
}
