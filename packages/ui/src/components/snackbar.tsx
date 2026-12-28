import { type ReactNode, useCallback, useMemo } from "react";
import { Toast } from "@base-ui/react/toast";
import { XIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

interface SnackbarOptions {
  title: ReactNode;
  description?: ReactNode;
  action?: { label: string; onClick: () => void };
  /** Milliseconds. 0 keeps it until dismissed. */
  timeout?: number;
}

/** Must be called under `<SnackbarProvider>`. */
const useSnackbar = () => {
  const { add, close } = Toast.useToastManager();
  const show = useCallback(
    ({ action, ...options }: SnackbarOptions) => {
      const id: string = add({
        ...options,
        actionProps: action && {
          children: action.label,
          onClick: () => {
            action.onClick();
            close(id);
          },
        },
      });
      return id;
    },
    [add, close]
  );
  return useMemo(() => ({ show, dismiss: close }), [show, close]);
};

function SnackbarList({ dismissLabel }: { dismissLabel: string }) {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["down", "left", "right"]}
      data-slot="snackbar"
      className="glass-popover android:bg-card android:backdrop-filter-none rounded-card text-foreground translate-x-(--toast-swipe-movement-x,0px) translate-y-(--toast-swipe-movement-y,0px) duration-400 data-ending-style:translate-y-5 data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-limited:opacity-0 data-starting-style:translate-y-[30px] data-starting-style:scale-[0.94] data-starting-style:opacity-0 data-swiping:transition-none pointer-events-auto absolute inset-x-0 transition-[translate,scale,opacity] ease-[cubic-bezier(0.2,1.1,0.4,1)]"
    >
      <Toast.Content className="min-h-13 flex items-center gap-1 py-1 pl-[18px] pr-1">
        <div className="text-callout min-w-0 flex-1 py-1.5">
          <Toast.Title data-slot="snackbar-title" className="font-normal" />
          <Toast.Description
            data-slot="snackbar-description"
            className="text-caption text-muted-foreground"
          />
        </div>
        <Toast.Action
          data-slot="snackbar-action"
          className="text-callout text-primary focus-visible:ring-primary/60 h-11 cursor-pointer rounded-full px-2.5 font-semibold outline-none focus-visible:ring-[3px]"
        />
        <Toast.Close
          // Base UI hides it from assistive tech until the snackbar has focus.
          aria-hidden={false}
          aria-label={dismissLabel}
          className="text-muted-foreground focus-visible:ring-primary/60 grid size-11 flex-none cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-[3px]"
        >
          <XIcon className="size-[18px]" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

function SnackbarProvider({
  children,
  className,
  dismissLabel = "Dismiss",
}: {
  children: ReactNode;
  /**
   * For one screen with something docked at the bottom, set
   * `--snackbar-bottom` on `<html>` instead.
   */
  className?: string;
  dismissLabel?: string;
}) {
  return (
    <Toast.Provider limit={1} timeout={4000}>
      {children}
      <Toast.Portal>
        <Toast.Viewport
          data-slot="snackbar-viewport"
          className={cn(
            "z-80 inset-x-(--page-x) pointer-events-none fixed mx-auto max-w-[608px] outline-none",
            className
          )}
        >
          <SnackbarList dismissLabel={dismissLabel} />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

export { SnackbarProvider, useSnackbar };
