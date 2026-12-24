"use client"

// React
import { useId } from "react"

// UI
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@harness-monorepo/ui/components/field"
import { Switch } from "@harness-monorepo/ui/components/switch"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface StoreOrdersFieldsProps {
  value: { autoAccept: boolean }
  onChange: (value: { autoAccept: boolean }) => void
  disabled?: boolean
  messages?: UiMessages
}

/** Whether a customer's order is accepted by itself, and which ones still wait for the shop. */
export function StoreOrdersFields({ value, onChange, disabled = false, messages = defaultMessages }: StoreOrdersFieldsProps) {
  const text = messages.store.orders
  const id = useId()

  return (
    <FieldSet>
      <FieldLegend variant="label">{text.legend}</FieldLegend>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor={id}>{text.autoAccept}</FieldLabel>
          <FieldDescription id={`${id}-hint`}>
            <strong className="text-foreground block font-medium">{value.autoAccept ? text.autoAcceptOn : text.autoAcceptOff}</strong>
            {text.autoAcceptHint}
          </FieldDescription>
        </FieldContent>
        <Switch id={id} checked={value.autoAccept} disabled={disabled} aria-describedby={`${id}-hint`} onCheckedChange={(autoAccept: boolean) => onChange({ autoAccept })} />
      </Field>
    </FieldSet>
  )
}
