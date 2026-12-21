"use client"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@harness-monorepo/ui/components/field"
import { Input } from "@harness-monorepo/ui/components/input"
import { Switch } from "@harness-monorepo/ui/components/switch"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { halfTypedDates, type CouponFormIssues, type CouponFormValues, type DiscountTargetOption, type HalfTypedDates } from "@harness-monorepo/ui/lib/discount-form"
import { DiscountAudienceField } from "./discount-audience-field"
import { DiscountPeriodFields } from "./discount-period-fields"
import { DiscountScopeField } from "./discount-scope-field"
import { DiscountValueFields } from "./discount-value-fields"
import { PromotionCategoryPicker, type PromotionCategoryOption } from "./promotion-category-picker"
import { PromotionProductPicker } from "./promotion-product-picker"

export interface CouponFormProps {
  value: CouponFormValues
  onChange: (value: CouponFormValues) => void
  /** What the catalogue answers for the product search; the screen owns the query. */
  productQuery: string
  onProductQueryChange: (query: string) => void
  productResults: readonly DiscountTargetOption[]
  productsSearching?: boolean
  /** Null while they are read. */
  categories: readonly PromotionCategoryOption[] | null
  /** The read of the categories failed: said so, with the way to ask again. */
  onRetryCategories?: () => void
  issues?: CouponFormIssues
  /** A refusal of the whole save, already a sentence. */
  error?: string
  /** With which of the two dates the browser holds half-typed: they read as blank, and are not. */
  onSubmit: (halfTyped: HalfTypedDates) => void
  onCancel: () => void
  pending?: boolean
  messages?: UiMessages
}

/**
 * One coupon as its owner fills it in: the code a customer will type, what it gives — a share, an
 * amount or a free delivery — where it applies — the whole cart, or the products or categories named
 * under the choice, which a free delivery has none of — what it asks of the cart, who it is for, whether the shop window may
 * show it, for how long, and how many times it may be used in all and by one customer. Every limit
 * left blank is no limit.
 */
export function CouponForm({
  value,
  onChange,
  productQuery,
  onProductQueryChange,
  productResults,
  productsSearching = false,
  categories,
  onRetryCategories,
  issues = {},
  error,
  onSubmit,
  onCancel,
  pending = false,
  messages = defaultMessages,
}: CouponFormProps) {
  const shared = messages.discounts
  const text = shared.coupons
  const set = (patch: Partial<CouponFormValues>) => onChange({ ...value, ...patch })
  const scope = value.kind === "FREE_SHIPPING" ? "CART" : value.scope

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(halfTypedDates(event.currentTarget))
      }}
      className="flex flex-col gap-6"
    >
      <Field data-invalid={issues.code ? true : undefined} className="max-w-sm">
        <FieldLabel htmlFor="coupon-code">{text.codeLabel}</FieldLabel>
        <Input
          id="coupon-code"
          value={value.code}
          maxLength={30}
          placeholder="BEMVINDO10"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="font-mono uppercase"
          disabled={pending}
          aria-invalid={issues.code ? true : undefined}
          aria-describedby="coupon-code-note"
          onChange={(event) => set({ code: event.target.value })}
        />
        {issues.code ? <FieldError id="coupon-code-note">{issues.code}</FieldError> : <FieldDescription id="coupon-code-note">{text.codeHelp}</FieldDescription>}
      </Field>

      <DiscountValueFields
        kinds={[
          { value: "PERCENT", label: shared.kindPercent },
          { value: "FIXED", label: shared.kindFixed },
          { value: "FREE_SHIPPING", label: text.kindFreeShipping },
        ]}
        kind={value.kind}
        percent={value.percent}
        amount={value.amount}
        onChange={set}
        issues={issues}
        disabled={pending}
        messages={messages}
      />

      {value.kind === "FREE_SHIPPING" ? null : <DiscountScopeField scope={scope} onChange={set} help={text.scopeHelp} disabled={pending} messages={messages} />}
      {scope === "PRODUCTS" ? (
        <PromotionProductPicker
          query={productQuery}
          onQueryChange={onProductQueryChange}
          results={productResults}
          searching={productsSearching}
          chosen={value.products}
          onChange={(products) => set({ products })}
          issue={issues.products}
          disabled={pending}
          messages={messages}
        />
      ) : null}
      {scope === "CATEGORIES" ? (
        <PromotionCategoryPicker categories={categories} onRetry={onRetryCategories} chosenIds={value.categoryIds} onChange={(categoryIds) => set({ categoryIds })} issue={issues.categories} disabled={pending} messages={messages} />
      ) : null}

      <Field data-invalid={issues.minSubtotal ? true : undefined} className="max-w-64">
        <FieldLabel htmlFor="coupon-minimum">{text.minSubtotalLabel}</FieldLabel>
        <Input
          id="coupon-minimum"
          inputMode="decimal"
          placeholder="0,00"
          value={value.minSubtotal}
          disabled={pending}
          aria-invalid={issues.minSubtotal ? true : undefined}
          aria-describedby="coupon-minimum-note"
          onChange={(event) => set({ minSubtotal: event.target.value })}
        />
        {issues.minSubtotal ? <FieldError id="coupon-minimum-note">{issues.minSubtotal}</FieldError> : <FieldDescription id="coupon-minimum-note">{scope === "CART" ? text.minSubtotalHelp : text.minSubtotalScopedHelp}</FieldDescription>}
      </Field>

      <DiscountAudienceField audience={value.audience} onChange={set} disabled={pending} messages={messages} />

      {/* Off by default, and said so in words: a code is private unless its owner chooses otherwise. */}
      <Field orientation="horizontal">
        <Switch id="coupon-shown" checked={value.shownInStore} disabled={pending} aria-describedby="coupon-shown-note" onCheckedChange={(shownInStore: boolean) => set({ shownInStore })} />
        <FieldContent>
          <FieldLabel htmlFor="coupon-shown">{text.shownInStoreLabel}</FieldLabel>
          <FieldDescription id="coupon-shown-note">{text.shownInStoreHelp}</FieldDescription>
        </FieldContent>
      </Field>

      <DiscountPeriodFields startsAt={value.startsAt} endsAt={value.endsAt} onChange={set} issues={issues} disabled={pending} messages={messages} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={issues.maxUses ? true : undefined}>
          <FieldLabel htmlFor="coupon-max-uses">{text.maxUsesLabel}</FieldLabel>
          <Input
            id="coupon-max-uses"
            inputMode="numeric"
            value={value.maxUses}
            disabled={pending}
            aria-invalid={issues.maxUses ? true : undefined}
            aria-describedby="coupon-max-uses-note"
            onChange={(event) => set({ maxUses: event.target.value })}
          />
          {issues.maxUses ? <FieldError id="coupon-max-uses-note">{issues.maxUses}</FieldError> : <FieldDescription id="coupon-max-uses-note">{text.maxUsesHelp}</FieldDescription>}
        </Field>
        <Field data-invalid={issues.maxUsesPerCustomer ? true : undefined}>
          <FieldLabel htmlFor="coupon-max-per-customer">{text.maxUsesPerCustomerLabel}</FieldLabel>
          <Input
            id="coupon-max-per-customer"
            inputMode="numeric"
            value={value.maxUsesPerCustomer}
            disabled={pending}
            aria-invalid={issues.maxUsesPerCustomer ? true : undefined}
            aria-describedby="coupon-max-per-customer-note"
            onChange={(event) => set({ maxUsesPerCustomer: event.target.value })}
          />
          {issues.maxUsesPerCustomer ? (
            <FieldError id="coupon-max-per-customer-note">{issues.maxUsesPerCustomer}</FieldError>
          ) : (
            <FieldDescription id="coupon-max-per-customer-note">{text.maxUsesPerCustomerHelp}</FieldDescription>
          )}
        </Field>
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {shared.save}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {shared.cancel}
        </Button>
      </div>
    </form>
  )
}
