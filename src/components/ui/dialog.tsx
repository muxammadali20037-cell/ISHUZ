"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;
const DialogPortal = DialogPrimitive.Portal;

const DialogOverlay = React.forwardRef<React.ComponentRef<typeof DialogPrimitive.Overlay>, React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>>(
  ({ className, ...props }, ref) => (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn("fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:duration-200 data-[state=closed]:duration-150", className)}
      {...props}
    />
  ),
);
DialogOverlay.displayName = "DialogOverlay";

/** Markazdagi modal (desktop) */
const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { title: string; description?: string; hideClose?: boolean }
>(({ className, children, title, description, hideClose, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-card p-5 shadow-lg",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        // operator panelidagi kabi: 300 ms da kattalashib, biroz pastdan; yopilish tez (150 ms)
        "data-[state=open]:slide-in-from-bottom-2.5 data-[state=open]:duration-300 data-[state=open]:ease-out data-[state=closed]:duration-150",
        className,
      )}
      {...props}
    >
      <DialogPrimitive.Title className="pr-8 text-lg font-semibold">{title}</DialogPrimitive.Title>
      {description ? <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">{description}</DialogPrimitive.Description> : null}
      <div className="mt-4">{children}</div>
      {!hideClose ? (
        <DialogPrimitive.Close className="tap-target absolute right-3 top-3 rounded-lg p-2 text-muted-foreground hover:bg-secondary" aria-label="Close">
          <X className="size-5" />
        </DialogPrimitive.Close>
      ) : null}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = "DialogContent";

/**
 * Bottom sheet (mobil): pastdan chiqadi, desktopda markazda modal.
 */
const Sheet = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    title: string;
    description?: string;
    footer?: React.ReactNode;
    /** sarlavha oldidagi belgi (masalan, AI yordamchi belgisi) */
    icon?: React.ReactNode;
    /** sarlavha qatoridagi qo'shimcha amal (yopish tugmasidan oldin) */
    headerAction?: React.ReactNode;
  }
>(({ className, children, title, description, footer, icon, headerAction, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl bg-card shadow-lg",
        "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0",
        // telefonda pastdan 300 ms da chiqadi; kompyuterda markazda kattalashib ochiladi (Dialog bilan bir xil)
        "data-[state=open]:duration-300 data-[state=open]:ease-out data-[state=closed]:duration-200 sm:data-[state=open]:zoom-in-95 sm:data-[state=open]:slide-in-from-bottom-2.5",
        className,
      )}
      {...props}
    >
      <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden />
      <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3">
        <div className="flex min-w-0 items-center gap-3">
          {icon}
          <div className="min-w-0">
            <DialogPrimitive.Title className="text-lg font-semibold">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-0.5 text-sm text-muted-foreground">{description}</DialogPrimitive.Description> : null}
          </div>
        </div>
        <div className="-mr-2 flex shrink-0 items-center gap-1">
          {headerAction}
          <DialogPrimitive.Close className="tap-target relative rounded-lg p-2 text-muted-foreground hover:bg-secondary" aria-label="Close">
            <X className="size-5" />
          </DialogPrimitive.Close>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
      {footer ? <div className="shrink-0 border-t border-border bg-card px-5 py-3 pb-safe">{footer}</div> : null}
    </DialogPrimitive.Content>
  </DialogPortal>
));
Sheet.displayName = "Sheet";

/** Tasdiqlash dialogi */
function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  destructive,
  loading,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  loading?: boolean;
  /**
   * Yopilganda fokus qaytadigan element (masalan, oynani ochgan «⋮» menyu tugmasi). Fokus yopilish boshidayoq qaytadi —
   * yopilish animatsiyasi oxirida kechikib qaytsa, shu orada qayta ochilgan menyuni yopib yuborardi (2026-12-15).
   */
  returnFocus?: React.RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next && returnFocus) returnFocus.current?.focus({ preventScroll: true });
      }}
    >
      <DialogContent title={title} description={description} hideClose onCloseAutoFocus={returnFocus ? (e) => e.preventDefault() : undefined}>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <button type="button" className="h-11 rounded-xl bg-secondary px-5 font-semibold">
              {cancelLabel}
            </button>
          </DialogClose>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={cn("h-11 rounded-xl px-5 font-semibold disabled:opacity-50", destructive ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground")}
          >
            {confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, Sheet, ConfirmDialog };
