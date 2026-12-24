"use client"

// Libs
import { CopyIcon, PlusIcon, XIcon } from "lucide-react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Input } from "@harness-monorepo/ui/components/input"
import { Switch } from "@harness-monorepo/ui/components/switch"
import { closesNextDay, FIRST_WINDOW, openingIssueKey, type OpeningFormWindow } from "@harness-monorepo/ui/lib/opening"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

/** As many stretches as a day takes: the API's bound is four a day, every day. */
const WINDOWS_A_DAY = 4

export interface OpeningDayRowProps {
  /** 0 is Sunday. */
  day: number
  windows: readonly OpeningFormWindow[]
  onChange: (windows: readonly OpeningFormWindow[]) => void
  /** This day's hours on every day. */
  onCopy: () => void
  issues?: Readonly<Record<string, string>>
  disabled?: boolean
  messages?: UiMessages
}

/** One day of the week: whether the shop opens, and from when to when — more than once, for a shop that stops for lunch. */
export function OpeningDayRow({ day, windows, onChange, onCopy, issues = {}, disabled = false, messages = defaultMessages }: OpeningDayRowProps) {
  const text = messages.opening.form
  const name = text.days[day] ?? ""
  const set = (at: number, patch: Partial<OpeningFormWindow>) => onChange(windows.map((window, index) => (index === at ? { ...window, ...patch } : window)))

  return (
    <li className="border-shell-border flex flex-col gap-3 border-t py-4 first:border-t-0 @lg:flex-row @lg:items-start">
      <div className="flex min-h-10 w-44 shrink-0 items-center gap-3">
        <Switch checked={windows.length > 0} disabled={disabled} aria-label={name} onCheckedChange={(on: boolean) => onChange(on ? [FIRST_WINDOW] : [])} />
        <span aria-hidden="true" className="text-sm font-medium">
          {name}
        </span>
      </div>

      {windows.length === 0 ? (
        <p className="text-muted-foreground flex min-h-10 items-center text-sm">{text.dayClosed}</p>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {windows.map((window, index) => {
            const issue = issues[openingIssueKey(day, index)]
            const issueId = `opening-${day}-${index}-issue`
            const named = { day: name, index: String(index + 1) }
            const field = { type: "time", disabled, className: "h-10 w-32", "aria-invalid": issue ? true : undefined, "aria-describedby": issue ? issueId : undefined } as const
            return (
              <div key={index} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Input {...field} aria-label={format(text.opensLabel, named)} value={window.opens} onChange={(event) => set(index, { opens: event.target.value })} />
                  <span>{text.until}</span>
                  <Input {...field} aria-label={format(text.closesLabel, named)} value={window.closes} onChange={(event) => set(index, { closes: event.target.value })} />
                  {windows.length > 1 ? (
                    <Button type="button" variant="ghost" size="icon" className="size-10" aria-label={format(text.removeWindow, named)} disabled={disabled} onClick={() => onChange(windows.filter((_, at) => at !== index))}>
                      <XIcon aria-hidden="true" />
                    </Button>
                  ) : null}
                  {closesNextDay(window) ? <span className="text-muted-foreground">{text.nextDay}</span> : null}
                </div>
                {issue ? (
                  <p id={issueId} className="text-destructive text-sm">
                    {issue}
                  </p>
                ) : null}
              </div>
            )
          })}
          <div className="flex flex-wrap gap-1">
            {windows.length < WINDOWS_A_DAY ? (
              <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange([...windows, { opens: "", closes: "" }])}>
                <PlusIcon aria-hidden="true" />
                {text.addWindow}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="sm" aria-label={format(text.copyLabel, { day: name })} disabled={disabled} onClick={onCopy}>
              <CopyIcon aria-hidden="true" />
              {text.copy}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
