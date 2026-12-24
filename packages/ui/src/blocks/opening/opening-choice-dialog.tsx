"use client"

// React
import { useId, useState } from "react"

// UI
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@harness-monorepo/ui/components/alert-dialog"
import { RadioGroup, RadioGroupItem } from "@harness-monorepo/ui/components/radio-group"

export interface OpeningChoice<T> {
  id: string
  label: string
  value: T
}

export interface OpeningChoiceDialogProps<T> {
  title: string
  text: string
  confirm: string
  cancel: string
  /** The first is chosen as it opens. */
  choices: readonly OpeningChoice<T>[]
  onConfirm: (value: T) => void
  onClose: () => void
}

/** For how long the shop opens or closes by hand: one choice and a yes. Mounted while it is asked, so it always opens on the first. */
export function OpeningChoiceDialog<T>({ title, text, confirm, cancel, choices, onConfirm, onClose }: OpeningChoiceDialogProps<T>) {
  const id = useId()
  const [chosen, setChosen] = useState(choices[0]?.id ?? "")

  return (
    <AlertDialog open onOpenChange={(open: boolean) => (open ? undefined : onClose())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <RadioGroup value={chosen} onValueChange={(next) => setChosen(String(next))} aria-label={title} className="gap-1">
          {choices.map((choice) => (
            <label key={choice.id} htmlFor={`${id}-${choice.id}`} className="hover:bg-muted flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm">
              <RadioGroupItem id={`${id}-${choice.id}`} value={choice.id} />
              {choice.label}
            </label>
          ))}
        </RadioGroup>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              const choice = choices.find((candidate) => candidate.id === chosen)
              if (choice) onConfirm(choice.value)
            }}
          >
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
