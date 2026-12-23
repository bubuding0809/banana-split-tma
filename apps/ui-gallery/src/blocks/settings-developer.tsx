import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { CopyIcon, KeyIcon, PlusIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Cell, CellCaption } from "@repo/ui/components/cell";
import { CodeBlock } from "@repo/ui/components/code-block";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { ActionRow, ConfirmDialog, LinkRow } from "./settings-parts";
import {
  getSettings,
  updateSettings,
  useBusy,
  useSettings,
} from "./settings-store";
import { type Params, useNav } from "./shell";

const MAX_NAME = 40;

export const TokenName = ({
  params,
  close,
}: {
  params: Params;
  close: () => void;
}) => {
  const { push } = useNav();
  const snackbar = useSnackbar();
  const formId = useId();
  const [busy, run] = useBusy();
  const [asking, setAsking] = useState(false);
  const [token] = useState(() => {
    const { tokens } = getSettings();
    return params.mode === "edit"
      ? (tokens.find(({ id }) => id === params.id) ?? tokens[0])
      : undefined;
  });
  const [name, setName] = useState(token?.name ?? "");
  const input = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();

  // After the drawer has slid up, so the keyboard does not fight it.
  useEffect(() => {
    const timer = setTimeout(
      () => input.current?.focus({ preventScroll: true }),
      450
    );
    return () => clearTimeout(timer);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed || busy) return;
    run(() => {
      const { tokens } = getSettings();
      if (token) {
        updateSettings({
          tokens: tokens.map((other) =>
            other.id === token.id ? { ...other, name: trimmed } : other
          ),
        });
        close();
        return;
      }
      const key = `example-token-${1000 + Math.floor(Math.random() * 9000)}`;
      updateSettings({
        tokens: [
          ...tokens,
          {
            id: `t${Date.now()}`,
            name: trimmed,
            prefix: key.slice(0, 16),
            created: "22/12/2026",
          },
        ],
        newKey: key,
      });
      close();
      if (params.fromDeveloper !== true) push("settings-developer");
    });
  };

  return (
    <>
      <DrawerBody>
        <form id={formId} onSubmit={submit}>
          <Section className="mb-0">
            <SectionHeader>Token name</SectionHeader>
            <SectionContent>
              <Cell render={<label />}>
                <Input
                  ref={input}
                  name="token-name"
                  aria-label="Token name"
                  autoComplete="off"
                  placeholder="e.g., CLI on Macbook"
                  maxLength={MAX_NAME}
                  value={name}
                  onValueChange={setName}
                />
              </Cell>
            </SectionContent>
            <SectionFooter>
              Give it a name so you can tell it apart from your other tokens.{" "}
              {trimmed.length}/{MAX_NAME}
            </SectionFooter>
          </Section>
        </form>
      </DrawerBody>
      <DrawerFooter>
        <Button type="submit" form={formId} disabled={!trimmed} loading={busy}>
          {token ? "Save" : "Create"}
        </Button>
        {token && (
          <Button
            variant="ghost"
            className="text-destructive"
            disabled={busy}
            onClick={() => setAsking(true)}
          >
            Revoke token
          </Button>
        )}
      </DrawerFooter>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        destructive
        title="Revoke this token?"
        description="Anything using it will lose access immediately."
        action="Revoke"
        onConfirm={() => {
          updateSettings({
            tokens: getSettings().tokens.filter(({ id }) => id !== token?.id),
          });
          close();
          snackbar.show({ title: "Token revoked" });
        }}
      />
    </>
  );
};

const setupPrompt = (key: string) =>
  `Hey agent, please install and configure the Banana Split CLI for this project:
1. Run \`npm install -g @banananasplitz/cli\`
2. Run \`banana login --api-key ${key}\`
3. Install the skill by evaluating \`banana install-skill\`, extracting the \`skill_path\` from the JSON, and copying that directory into your skills folder.
4. Confirm you can read the skill, then run \`banana list-expenses\` to verify the connection.`;

const CopySection = ({
  title,
  text,
  action,
  copied,
  footer,
}: {
  title: string;
  text: string;
  action: string;
  copied: string;
  footer: string;
}) => {
  const snackbar = useSnackbar();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      snackbar.show({ title: `${copied}. Paste it where you need it.` });
    } catch {
      snackbar.show({ title: "Couldn't copy. Select the text instead." });
    }
  };
  return (
    <Section className="last:mb-0">
      <SectionHeader>{title}</SectionHeader>
      <SectionContent>
        <CodeBlock>{text}</CodeBlock>
        <ActionRow
          icon={<CopyIcon strokeWidth={1.8} />}
          onClick={() => void copy()}
        >
          {action}
        </ActionRow>
      </SectionContent>
      <SectionFooter>{footer}</SectionFooter>
    </Section>
  );
};

export const Developer = () => {
  const { open } = useNav();
  const { tokens, newKey } = useSettings();
  // Keeps the key on screen while the drawer slides down.
  const [shownKey, setShownKey] = useState(newKey);
  if (newKey && newKey !== shownKey) setShownKey(newKey);

  return (
    <>
      <Section>
        <SectionHeader>API access</SectionHeader>
        <SectionContent>
          <ActionRow
            icon={<PlusIcon />}
            onClick={() => open("token-name", { fromDeveloper: true })}
          >
            Generate new token
          </ActionRow>
          {tokens.map((token) => (
            <LinkRow
              key={token.id}
              color="red"
              icon={<KeyIcon />}
              title={token.name}
              description={
                <CellCaption>
                  Created {token.created} ·{" "}
                  <span className="whitespace-nowrap">{token.prefix}…</span>
                </CellCaption>
              }
              onClick={() =>
                open("token-name", {
                  mode: "edit",
                  id: token.id,
                  title: "Edit token",
                })
              }
            />
          ))}
        </SectionContent>
        <SectionFooter>
          Tokens let the CLI and agents act on your behalf. Revoke anything you
          don&apos;t recognize.
        </SectionFooter>
      </Section>
      <Drawer
        open={newKey !== null}
        onOpenChange={(isOpen) => !isOpen && updateSettings({ newKey: null })}
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>New token</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            {shownKey && (
              <>
                <CopySection
                  title="Your token"
                  text={shownKey}
                  action="Copy token"
                  copied="Token copied"
                  footer="Copy this key now — you won't see it again."
                />
                <CopySection
                  title="Set up an agent"
                  text={setupPrompt(shownKey)}
                  action="Copy agent setup prompt"
                  copied="Agent setup prompt copied"
                  footer="Paste into Claude or ChatGPT and it'll wire up the CLI for you."
                />
              </>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
};
