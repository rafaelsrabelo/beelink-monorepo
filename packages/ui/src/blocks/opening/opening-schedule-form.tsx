"use client"

// React
import { useId, type FormEvent } from "react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Switch } from "@harness-monorepo/ui/components/switch"
import { WEEK, type OpeningFormIssues, type OpeningFormValues } from "@harness-monorepo/ui/lib/opening"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { OpeningDayRow } from "./opening-day-row"

export interface OpeningScheduleFormProps {
  value: OpeningFormValues
  onChange: (value: OpeningFormValues) => void
  onSubmit: () => void
  issues?: OpeningFormIssues
  pending?: boolean
  /** The API's refusal, in words. */
  error?: string
  /** The last save went through and nothing was typed since. */
  saved?: boolean
  messages?: UiMessages
}

/** The shop's week: whether it follows hours, and which. Switched off, the hours are kept out of sight and not lost. */
export function OpeningScheduleForm({ value, onChange, onSubmit, issues = {}, pending = false, error, saved = false, messages = defaultMessages }: OpeningScheduleFormProps) {
  const text = messages.opening.form
  const id = useId()
  const said = error ?? issues.form

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form noValidate onSubmit={submit} className="flex w-full flex-col gap-4">
      <p className="text-muted-foreground text-sm">{text.intro}</p>
      <section aria-labelledby={`${id}-title`} className="bg-shell-surface border-shell-border flex flex-col gap-4 rounded-xl border p-4 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 id={`${id}-title`} className="font-semibold">
              {text.scheduled}
            </h3>
            <p id={`${id}-hint`} className="text-muted-foreground text-sm">
              {value.scheduled ? text.scheduledHint : text.alwaysOpen}
            </p>
          </div>
          <Switch checked={value.scheduled} disabled={pending} aria-labelledby={`${id}-title`} aria-describedby={`${id}-hint`} onCheckedChange={(scheduled: boolean) => onChange({ ...value, scheduled })} />
        </div>
        {value.scheduled ? (
          <ul className="@container flex flex-col">
            {WEEK.map((day) => {
              const windows = value.days[day] ?? []
              return (
                <OpeningDayRow
                  key={day}
                  day={day}
                  windows={windows}
                  onChange={(next) => onChange({ ...value, days: value.days.map((before, at) => (at === day ? next : before)) })}
                  onCopy={() => onChange({ ...value, days: value.days.map(() => windows) })}
                  issues={issues.windows}
                  disabled={pending}
                  messages={messages}
                />
              )
            })}
          </ul>
        ) : null}
      </section>

      <div className="bg-card border-border sticky bottom-[var(--frame-bottom,0px)] flex flex-wrap items-center justify-end gap-3 rounded-lg border px-6 py-4 shadow-sm">
        {/* In the page before there is anything to say, so a reader hears the answer arrive. */}
        <p aria-live="polite" className={said ? "text-destructive mr-auto text-sm" : "text-muted-foreground mr-auto text-sm"}>
          {said ?? (saved ? text.saved : null)}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? text.saving : text.save}
        </Button>
      </div>
    </form>
  )
}
