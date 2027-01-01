"use client"

// Libs
import { PackageIcon, SearchIcon } from "lucide-react"

// UI
import { Picture } from "@harness-monorepo/ui/components/picture"
import { Button, buttonVariants } from "@harness-monorepo/ui/components/button"
import { Input } from "@harness-monorepo/ui/components/input"
import { Switch } from "@harness-monorepo/ui/components/switch"
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"

export interface GestorProductRow {
  id: string
  name: string
  /** "Dindins · R$ 7,00", as the screen wrote it. */
  detail: string
  imageUrl: string | null
  /** On sale: what the switch says. */
  active: boolean
  /** On sale and counted down to none: the shop shows it as sold out, whatever the switch says. */
  soldOut: boolean
}

export type GestorProductFilter = "all" | "on" | "off"
const FILTERS = ["all", "on", "off"] as const satisfies readonly GestorProductFilter[]

export interface GestorProductListProps {
  rows: readonly GestorProductRow[]
  onToggle: (id: string, active: boolean) => void
  search: string
  onSearchChange: (search: string) => void
  filter: GestorProductFilter
  onFilterChange: (filter: GestorProductFilter) => void
  /** Whether the shop has any product at all: an empty list is then a search that found none. */
  hasProducts: boolean
  /** Absent when every row is here. */
  onShowMore?: () => void
  /** The panel's list, where a product is made or changed: the manager only switches. */
  editHref: string
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/** The shop's products as the counter needs them: found by name, and switched on and off in one tap. */
export function GestorProductList({ rows, onToggle, search, onSearchChange, filter, onFilterChange, hasProducts, onShowMore, editHref, linkComponent: Link = AnchorLink, messages = defaultMessages }: GestorProductListProps) {
  const text = messages.gestor.products

  const glyph = (
    <span aria-hidden="true" className="bg-muted text-shell-muted flex size-12 shrink-0 items-center justify-center rounded-lg">
      <PackageIcon className="size-5" />
    </span>
  )

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground text-2xl font-bold">{text.title}</h1>
          <p className="text-shell-muted text-sm">{text.intro}</p>
        </div>
        <Link href={editHref} className={buttonVariants({ variant: "outline", className: "h-11 px-4" })}>
          {text.edit}
        </Link>
      </header>

      {hasProducts ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-60">
            <SearchIcon aria-hidden="true" className="text-shell-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input type="search" aria-label={text.search} placeholder={text.search} value={search} onChange={(event) => onSearchChange(event.target.value)} className="bg-shell-surface h-11 pl-9" />
          </div>
          <div role="group" aria-label={text.filterLabel} className="flex gap-1">
            {FILTERS.map((key) => (
              <Button key={key} type="button" variant={key === filter ? "default" : "ghost"} aria-pressed={key === filter} className="h-11" onClick={() => onFilterChange(key)}>
                {text.filters[key]}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p role="status" className="text-shell-muted bg-shell-surface rounded-xl border p-6 text-center text-sm">
          {hasProducts ? text.noResults : text.empty}
        </p>
      ) : (
        <ul className="bg-shell-surface border-shell-border divide-shell-border flex flex-col divide-y rounded-2xl border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-3 px-4 py-2.5">
              {row.imageUrl ? (
                <Picture fallback={glyph} src={row.imageUrl} alt="" loading="lazy" className={cn("size-12 shrink-0 rounded-lg object-cover", !row.active && "opacity-50 grayscale")} />
              ) : (
                glyph
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn("font-medium break-words", row.active ? "text-foreground" : "text-shell-muted")}>{row.name}</span>
                <span className="text-shell-muted text-sm">
                  {row.detail}
                  {row.active && row.soldOut ? <span className="text-foreground font-medium"> · {text.soldOut}</span> : null}
                </span>
              </div>
              <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-3 pl-2 text-sm">
                <span aria-hidden="true" className={cn("hidden sm:inline", row.active ? "text-foreground" : "text-shell-muted")}>
                  {row.active ? text.on : text.off}
                </span>
                <Switch checked={row.active} onCheckedChange={(on: boolean) => onToggle(row.id, on)} aria-label={format(text.switchLabel, { name: row.name })} />
              </label>
            </li>
          ))}
        </ul>
      )}

      {onShowMore ? (
        <Button type="button" variant="outline" className="h-11 self-center" onClick={onShowMore}>
          {text.showMore}
        </Button>
      ) : null}
    </div>
  )
}
