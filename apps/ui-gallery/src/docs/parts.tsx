import { CheckIcon, CopyIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";

export const Code = ({
  snippet: { code, html },
  className,
}: {
  snippet: DocsSnippet;
  className?: string;
}) => {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = () =>
    navigator.clipboard.writeText(code).then(
      () => setState("copied"),
      () => setState("failed")
    );

  return (
    <div
      className={cn(
        "bg-card rounded-card relative min-w-0 overflow-hidden",
        className
      )}
    >
      <Button
        variant="secondary"
        size="sm"
        className="bg-card right-2.5 top-2.5 max-sm:ml-auto max-sm:mr-2 max-sm:mt-2 max-sm:flex sm:absolute"
        onClick={copy}
      >
        {state === "copied" ? (
          <CheckIcon className="size-4" />
        ) : (
          <CopyIcon className="size-4" />
        )}
        <span aria-live="polite">
          {{ idle: "Copy", copied: "Copied", failed: "Not copied" }[state]}
        </span>
      </Button>
      <div
        className="docs-code"
        // Highlighted while building, from files in this folder.
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
};

/** A page of its own, so popups stay inside the phone. */
export const Phone = ({
  src,
  title,
  dark,
  className,
}: {
  src: string;
  title: string;
  dark: boolean;
  className?: string;
}) => {
  const frame = useRef<HTMLIFrameElement>(null);
  // Later changes go straight to the page inside, so it keeps its state.
  const [initialDark] = useState(dark);
  const setTheme = () =>
    frame.current?.contentDocument?.documentElement.classList.toggle(
      "dark",
      dark
    );
  useEffect(() => {
    setTheme();
  });
  const [path, hash] = src.split("#");
  return (
    <div
      className={cn(
        "w-full max-w-[390px] overflow-hidden rounded-[44px] border-[9px] border-[#1c1c1e] bg-black shadow-[0_18px_50px_rgb(0_0_0/0.18)] dark:border-[#3a3a3c]",
        className
      )}
    >
      <iframe
        ref={frame}
        title={title}
        src={`${path}?theme=${initialDark ? "dark" : "light"}#${hash}`}
        onLoad={setTheme}
        className="block size-full"
      />
    </div>
  );
};

export const PageTitle = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <header className="mb-8">
    <h1 className="text-[34px] font-bold leading-[41px] tracking-tight">
      {title}
    </h1>
    <p className="text-section-label mt-2 max-w-[60ch] text-[19px] leading-[27px]">
      {children}
    </p>
  </header>
);

export const Block = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="mb-10 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    <h2 className="text-heading font-bold">{title}</h2>
    {children}
  </section>
);

export const Text = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[65ch] text-[17px] leading-[26px]">{children}</p>
);

export const Mono = ({ children }: { children: ReactNode }) => (
  <code className="bg-muted rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">
    {children}
  </code>
);
