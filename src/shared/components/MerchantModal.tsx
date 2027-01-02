import { useRef, type ComponentProps, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/shared/lib/utils";

interface MerchantModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  description?: ReactNode;
  size?: string;
  bodyClassName?: string;
  showCloseButton?: boolean;
  dismissible?: boolean;
  closeOnBackdrop?: boolean;
  onOpenAutoFocus?: ComponentProps<typeof Dialog.Content>["onOpenAutoFocus"];
  onCloseAutoFocus?: ComponentProps<typeof Dialog.Content>["onCloseAutoFocus"];
}

export function MerchantModal({
  isOpen,
  onClose,
  title,
  children,
  description,
  size = "max-w-lg",
  bodyClassName,
  showCloseButton = true,
  dismissible = true,
  closeOnBackdrop = true,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: MerchantModalProps) {
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && dismissible) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-black/50"
          onClick={(event) => {
            if (dismissible && closeOnBackdrop && event.button === 0 && !event.ctrlKey) onClose();
          }}
        />
        <Dialog.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl",
            size,
          )}
          {...(!description && { "aria-describedby": undefined })}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
            onOpenAutoFocus?.(event);
          }}
          onCloseAutoFocus={(event) => {
            onCloseAutoFocus?.(event);
            if (!event.defaultPrevented && opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus({ preventScroll: true });
            }
          }}
        >
          <header
            className={cn(
              "shrink-0 border-b border-border px-4 py-3 sm:px-6",
              showCloseButton && "pr-14 sm:pr-14",
            )}
          >
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            {description && (
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {description}
              </Dialog.Description>
            )}
          </header>
          <div
            className={cn("min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6", bodyClassName)}
          >
            {children}
          </div>
          {showCloseButton && (
            <Dialog.Close
              type="button"
              aria-label="Close"
              disabled={!dismissible}
              className="absolute top-1 right-2 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
