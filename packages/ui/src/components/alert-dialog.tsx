import type { ComponentProps } from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

function AlertDialogContent({
  className,
  ...props
}: PartProps<typeof AlertDialogPrimitive.Popup>) {
  return (
    <AlertDialogPrimitive.Portal>
      {/* forceRender: Base UI drops the backdrop of a dialog opened from a drawer. */}
      <AlertDialogPrimitive.Backdrop
        forceRender
        data-slot="alert-dialog-overlay"
        className="z-70 opacity-(--scrim) data-ending-style:opacity-0 data-starting-style:opacity-0 fixed inset-0 bg-black transition-opacity duration-200"
      />
      <AlertDialogPrimitive.Viewport className="z-70 fixed inset-0 grid place-items-center p-4">
        <AlertDialogPrimitive.Popup
          data-slot="alert-dialog-content"
          className={cn(
            "bg-card/95 text-foreground duration-350 data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[1.15] data-starting-style:opacity-0 w-[300px] max-w-full rounded-[34px] px-3.5 pb-3.5 pt-[22px] shadow-[0_8px_40px_rgb(0_0_0/0.18)] outline-none backdrop-blur-xl transition-[scale,opacity] ease-[cubic-bezier(0.2,1.1,0.4,1)]",
            className
          )}
          {...props}
        />
      </AlertDialogPrimitive.Viewport>
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogTitle({
  className,
  ...props
}: PartProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn("text-body mx-2 mb-1.5 font-semibold", className)}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: PartProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-callout mx-2", className)}
      {...props}
    />
  );
}

function AlertDialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn("mt-5 flex gap-2", className)}
      {...props}
    />
  );
}

const actionClass =
  "text-body h-12 min-w-0 flex-1 cursor-pointer truncate rounded-full px-3 text-center font-medium outline-none transition-opacity duration-200 focus-visible:ring-[3px] focus-visible:ring-primary/60 active:opacity-60 disabled:opacity-40";

function AlertDialogCancel({
  className,
  ...props
}: PartProps<typeof AlertDialogPrimitive.Close>) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      className={cn(actionClass, "bg-foreground/12", className)}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  variant = "default",
  ...props
}: PartProps<typeof AlertDialogPrimitive.Close> & {
  variant?: "default" | "destructive";
}) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-action"
      className={cn(
        actionClass,
        variant === "destructive"
          ? "bg-destructive text-destructive-foreground"
          : "bg-primary text-primary-foreground",
        className
      )}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
};
