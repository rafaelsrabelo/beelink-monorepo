"use client"

// React
import { useId, useState, type ReactNode } from "react"

// Libs
import { BikeIcon, CheckCheckIcon, ChevronDownIcon, CookingPotIcon, InboxIcon, ShoppingBagIcon, type LucideIcon } from "lucide-react"

// UI
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import type { GestorColumnKey } from "./gestor-types"

const ICONS: Record<GestorColumnKey, LucideIcon> = { NEW: InboxIcon, PREPARING: CookingPotIcon, READY: ShoppingBagIcon, ON_THE_WAY: BikeIcon, DONE: CheckCheckIcon }

export interface GestorSectionProps {
  section: GestorColumnKey
  count: number
  /** The orders in it; what the section is for is said in their place while there is none. */
  children: ReactNode
  /** Under the orders, or under the words of an empty section. */
  footer?: ReactNode
  messages?: UiMessages
}

/** One section of the board, folded by its own heading: a shop with no deliveries gives that room to its kitchen. */
export function GestorSection({ section, count, children, footer, messages = defaultMessages }: GestorSectionProps) {
  const text = messages.gestor.board
  const id = useId()
  const [open, setOpen] = useState(true)
  const Icon = ICONS[section]

  return (
    <section aria-labelledby={`${id}-title`} className={cn("bg-shell flex shrink-0 flex-col rounded-2xl", open && section !== "NEW" && "lg:grow")}>
      <h2 id={`${id}-title`} className="text-foreground text-sm font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-orders`}
          onClick={() => setOpen(!open)}
          className="focus-visible:ring-ring flex min-h-11 w-full items-center gap-2 rounded-2xl px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
          <span>{text.columns[section]}</span>{" "}
          <span className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums", count > 0 ? "bg-header text-header-foreground" : "bg-shell-surface text-shell-muted")}>{count}</span>
          <ChevronDownIcon aria-hidden="true" className={cn("ml-auto size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
        </button>
      </h2>
      <div id={`${id}-orders`} hidden={!open} className={cn("flex-1 flex-col gap-2 px-2 pb-2", open && "flex")}>
        {count > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(13.5rem,100%),1fr))] items-start gap-2">{children}</div>
        ) : (
          <p className="text-shell-muted flex flex-1 flex-col items-center justify-center gap-2 px-4 py-4 text-center text-sm">
            <Icon aria-hidden="true" className="size-6" />
            {text.empty[section]}
          </p>
        )}
        {footer}
      </div>
    </section>
  )
}
