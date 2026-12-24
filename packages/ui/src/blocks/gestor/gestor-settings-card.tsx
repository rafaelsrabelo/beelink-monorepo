"use client"

// React
import type { FormEvent, ReactNode } from "react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Card, CardContent } from "@harness-monorepo/ui/components/card"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface GestorSettingsCardProps {
  /** The fields: the same blocks the full panel's settings draw. */
  children: ReactNode
  onSubmit: () => void
  pending?: boolean
  /** The refusal, in words. */
  error?: string
  /** The last save went through and nothing was changed since. */
  saved?: boolean
  messages?: UiMessages
}

/** One group of the manager's settings, with a save of its own. */
export function GestorSettingsCard({ children, onSubmit, pending = false, error, saved = false, messages = defaultMessages }: GestorSettingsCardProps) {
  const text = messages.gestor.settings

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form noValidate onSubmit={submit}>
      <Card>
        <CardContent className="flex flex-col gap-6">
          {children}
          <div className="flex flex-wrap items-center justify-end gap-3">
            {/* In the page before there is anything to say, so a reader hears the answer arrive. */}
            <p aria-live="polite" className={error ? "text-destructive mr-auto text-sm" : "text-muted-foreground mr-auto text-sm"}>
              {error ?? (saved ? text.saved : null)}
            </p>
            <Button type="submit" disabled={pending}>
              {pending ? text.saving : text.save}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
