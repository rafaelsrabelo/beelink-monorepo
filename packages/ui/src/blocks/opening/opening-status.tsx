"use client"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import type { OpeningTurn } from "@harness-monorepo/ui/lib/opening"
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { OpeningChoiceDialog, type OpeningChoice } from "./opening-choice-dialog"

const PAUSES = [15, 30, 60] as const
const EXTRA_HOURS = [1, 2, 4] as const

export interface OpeningStatusProps {
  /** Null while it is read. */
  open: boolean | null
  /** "Fecha hoje às 22:00", as the screen wrote it. */
  detail: string
  /** Whether the shop follows hours: only then can it close "until the next opening". */
  scheduled: boolean
  /** The question on screen. The screen holds it, since it is the API that says whether opening asks for how long. */
  asking: "OPEN" | "CLOSED" | null
  /** "Fechar loja" or "Abrir loja" pressed. */
  onPress: () => void
  onTurn: (turn: OpeningTurn) => void
  onCancel: () => void
  /** Shows the week's hours; absent where they are on the page already. */
  onHours?: () => void
  pending?: boolean
  /** The API's refusal, or a read that failed, in words. */
  error?: string
  className?: string
  messages?: UiMessages
}

/** Whether the shop takes orders now, until when, and the button that opens or closes it by hand. */
export function OpeningStatus({ open, detail, scheduled, asking, onPress, onTurn, onCancel, onHours, pending = false, error, className, messages = defaultMessages }: OpeningStatusProps) {
  const text = messages.opening.status

  if (open === null) {
    return (
      <div role="status" aria-busy={error ? undefined : true} className={cn("bg-shell-surface flex flex-col gap-2 rounded-lg p-3", className)}>
        {error ? (
          <p className="text-destructive text-sm">{error}</p>
        ) : (
          <>
            <span className="sr-only">{text.loading}</span>
            <Skeleton aria-hidden="true" className="h-5 w-28" />
            <Skeleton aria-hidden="true" className="h-10 w-full" />
          </>
        )}
      </div>
    )
  }

  const closing = messages.opening.closeDialog
  const opening = messages.opening.openDialog
  const closeChoices: OpeningChoice<OpeningTurn>[] = [
    ...PAUSES.map((minutes) => ({ id: String(minutes), label: format(closing.minutes, { count: String(minutes) }), value: { to: "CLOSED", minutes } as const })),
    ...(scheduled ? [{ id: "next", label: closing.nextOpening, value: { to: "CLOSED" } as const }] : []),
    { id: "reopened", label: closing.untilReopened, value: { to: "CLOSED", untilReopened: true } },
  ]
  const openChoices: OpeningChoice<OpeningTurn>[] = EXTRA_HOURS.map((hours) => ({
    id: String(hours),
    label: hours === 1 ? opening.hour : format(opening.hours, { count: String(hours) }),
    value: { to: "OPEN", minutes: hours * 60 },
  }))

  return (
    <section aria-label={text.region} className={cn("bg-shell-surface flex flex-wrap items-center gap-3 rounded-lg p-3 text-sm", className)}>
      <div aria-live="polite" className="flex min-w-0 flex-1 basis-36 flex-col gap-1">
        <p className={cn("w-fit rounded-full px-2.5 py-1 text-xs font-bold", open ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>{open ? text.open : text.closed}</p>
        <p className="text-foreground">{detail}</p>
      </div>
      <div className="flex flex-1 basis-36 gap-2 sm:max-w-56">
        <Button type="button" variant={open ? "outline" : "default"} className="h-10 flex-1 font-semibold" onClick={onPress} disabled={pending} focusableWhenDisabled>
          {open ? text.close : text.reopen}
        </Button>
        {onHours ? (
          <Button type="button" variant="ghost" className="h-10" onClick={onHours}>
            {text.hours}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-destructive w-full text-sm">
          {error}
        </p>
      ) : null}

      {asking === "CLOSED" ? <OpeningChoiceDialog title={closing.title} text={closing.text} confirm={closing.confirm} cancel={closing.cancel} choices={closeChoices} onConfirm={onTurn} onClose={onCancel} /> : null}
      {asking === "OPEN" ? <OpeningChoiceDialog title={opening.title} text={opening.text} confirm={opening.confirm} cancel={opening.cancel} choices={openChoices} onConfirm={onTurn} onClose={onCancel} /> : null}
    </section>
  )
}
