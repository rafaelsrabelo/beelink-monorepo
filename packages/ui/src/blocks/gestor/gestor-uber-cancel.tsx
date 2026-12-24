"use client"

// UI
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@harness-monorepo/ui/components/alert-dialog"
import { buttonVariants } from "@harness-monorepo/ui/components/button"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface GestorUberCancelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  messages?: UiMessages
}

/** Asked before a courier is called off: Uber may charge for one already at the shop. */
export function GestorUberCancel({ open, onOpenChange, onConfirm, messages = defaultMessages }: GestorUberCancelProps) {
  const text = messages.gestor.uber

  return (
    <AlertDialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text.cancelTitle}</AlertDialogTitle>
          <AlertDialogDescription>{text.cancelBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{text.cancelKeep}</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            onClick={() => {
              onOpenChange(false)
              onConfirm()
            }}
          >
            {text.cancelConfirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
