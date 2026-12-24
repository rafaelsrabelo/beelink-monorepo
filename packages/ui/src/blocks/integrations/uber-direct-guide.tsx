// React
import { useId } from "react"

// Libs
import { ExternalLinkIcon } from "lucide-react"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface UberDirectGuideProps {
  /** Uber Direct itself, where the account is opened and the keys are copied from. The address is the screen's to know. */
  uberHref: string
  messages?: UiMessages
}

const STEPS = ["account", "billing", "keys", "paste", "turnOn"] as const
const NOTES = ["price", "vehicle", "payment", "approval"] as const

/**
 * How a shop connects its Uber Direct account, step by step, and what it should know before selling
 * with it: who pays a difference in price, that Uber picks the vehicle, and that its courier takes
 * no payment. Shown connected or not; the link leaves for another tab.
 */
export function UberDirectGuide({ uberHref, messages = defaultMessages }: UberDirectGuideProps) {
  const text = messages.integrations.uberDirect.guide
  const id = useId()

  return (
    <section aria-labelledby={`${id}-title`} className="bg-shell-surface border-shell-border flex flex-col gap-4 rounded-xl border p-4 shadow-xs sm:p-6">
      <h2 id={`${id}-title`} className="font-semibold">
        {text.title}
      </h2>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
        {STEPS.map((step) => (
          <li key={step}>{text.steps[step]}</li>
        ))}
      </ol>
      <a href={uberHref} target="_blank" rel="noopener noreferrer" className="text-foreground inline-flex w-fit items-center gap-1 text-sm underline underline-offset-4">
        {text.openLink} <span className="sr-only">{text.newTab}</span>
        <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
      </a>

      <div className="bg-muted flex flex-col gap-2 rounded-lg px-3 py-3">
        <h3 className="text-sm font-medium">{text.notesTitle}</h3>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {NOTES.map((note) => (
            <li key={note}>{text.notes[note]}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
