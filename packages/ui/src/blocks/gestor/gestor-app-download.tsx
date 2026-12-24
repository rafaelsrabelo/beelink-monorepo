// Libs
import { BellRingIcon, DownloadIcon, PowerIcon, RefreshCwIcon, type LucideIcon } from "lucide-react"

// UI
import { buttonVariants } from "@harness-monorepo/ui/components/button"
import { Card, CardContent } from "@harness-monorepo/ui/components/card"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

const GAIN_ICONS: Record<keyof UiMessages["gestor"]["desktop"]["gains"], LucideIcon> = { rings: BellRingIcon, opens: PowerIcon, updates: RefreshCwIcon }

export interface GestorAppDownloadProps {
  /** The installer itself: following it starts the download. */
  downloadHref: string
  messages?: UiMessages
}

/**
 * The manager as a Windows app (plan 2026-12-24--app-windows-do-gestor): what it does that a tab
 * does not, the installer, and the steps — Windows' own warning among them, since a shopkeeper who
 * meets it unannounced stops there.
 */
export function GestorAppDownload({ downloadHref, messages = defaultMessages }: GestorAppDownloadProps) {
  const text = messages.gestor.desktop

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-bold">{text.title}</h1>
        <p className="text-shell-muted text-sm">{text.intro}</p>
      </header>

      <Card>
        <CardContent className="flex flex-col gap-6">
          <ul className="grid gap-4 sm:grid-cols-3">
            {(Object.keys(GAIN_ICONS) as (keyof typeof GAIN_ICONS)[]).map((key) => {
              const Icon = GAIN_ICONS[key]
              return (
                <li key={key} className="flex items-start gap-3 text-sm">
                  <Icon aria-hidden="true" className="text-foreground mt-0.5 size-5 shrink-0" />
                  <span>{text.gains[key]}</span>
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <a href={downloadHref} className={buttonVariants({ className: "h-11 px-6 text-base font-semibold" })}>
              <DownloadIcon aria-hidden="true" className="size-5" />
              {text.download}
            </a>
            <p className="text-muted-foreground text-sm">{text.requirements}</p>
          </div>
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-foreground text-lg font-semibold">{text.stepsTitle}</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          {text.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="text-shell-muted text-sm">{text.closing}</p>
      </section>
    </div>
  )
}
