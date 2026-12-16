"use client"

// UI
import { FieldDescription, FieldLegend, FieldSet } from "@harness-monorepo/ui/components/field"
import { ToggleGroup, ToggleGroupItem } from "@harness-monorepo/ui/components/toggle-group"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import type { PromotionScopeValue } from "@harness-monorepo/ui/lib/discount-form"

export interface DiscountScopeFieldProps {
  scope: PromotionScopeValue
  onChange: (patch: { scope: PromotionScopeValue }) => void
  /** A sentence under the choice; none when absent. */
  help?: string
  disabled?: boolean
  messages?: UiMessages
}

const SCOPES = ["CART", "PRODUCTS", "CATEGORIES"] as const satisfies readonly PromotionScopeValue[]
const PRESSED = "aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"

/** Where a promotion or a coupon applies: the whole cart, or the products or the categories named under it. */
export function DiscountScopeField({ scope, onChange, help, disabled = false, messages = defaultMessages }: DiscountScopeFieldProps) {
  const text = messages.discounts.promotions
  const label: Record<PromotionScopeValue, string> = { CART: text.scopeCart, PRODUCTS: text.scopeProducts, CATEGORIES: text.scopeCategories }

  return (
    <FieldSet className="flex flex-col gap-2">
      <FieldLegend variant="label">{text.scopeLabel}</FieldLegend>
      <ToggleGroup
        value={[scope]}
        // Pressing the chosen one again would leave none; a discount always applies somewhere.
        onValueChange={(next: string[]) => {
          const chosen = SCOPES.find((option) => option === next[0])
          if (chosen) onChange({ scope: chosen })
        }}
        disabled={disabled}
        className="flex-wrap"
      >
        {SCOPES.map((option) => (
          <ToggleGroupItem key={option} value={option} variant="outline" className={PRESSED}>
            {label[option]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {help ? <FieldDescription>{help}</FieldDescription> : null}
    </FieldSet>
  )
}
