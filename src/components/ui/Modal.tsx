"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useKeyboard } from "@/components/KeyboardProvider";
import { IconButton } from "@/components/ui/Button";

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const { isOpen: keyboardOpen } = useKeyboard();
  return (
    <div
      className={clsx(
        "fixed inset-0 z-50 flex justify-center bg-black/70 light:bg-highlight/60 p-6",
        // Move up out of the keyboard's way while typing.
        keyboardOpen ? "items-start pt-6" : "items-center"
      )}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx(
          "flex w-full flex-col rounded-3xl bg-zinc-900 text-kiosk-xl shadow-2xl ring-1 ring-zinc-800",
          wide ? "max-w-5xl" : "max-w-3xl",
          keyboardOpen ? "max-h-[52vh]" : "max-h-[90vh]"
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 py-4 pl-8 pr-4">
          <h2 className="truncate text-kiosk-2xl font-bold">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={32} />
          </IconButton>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto px-8 py-6">{children}</div>
        {footer && <div className="flex gap-4 border-t border-zinc-800 px-8 py-5">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="min-h-24 flex-1 rounded-2xl bg-zinc-800 text-kiosk-xl font-semibold" onClick={onClose}>
            Cancel
          </button>
          <button
            className="min-h-24 flex-1 rounded-2xl bg-red-600 text-kiosk-xl font-semibold text-white"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-kiosk-lg text-zinc-300">{message}</div>
    </Modal>
  );
}
