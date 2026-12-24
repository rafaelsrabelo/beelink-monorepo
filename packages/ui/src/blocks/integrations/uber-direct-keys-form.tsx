"use client"

// React
import { useEffect, useId, useRef, useState, type FormEvent } from "react"

// Libs
import { EyeIcon, EyeOffIcon } from "lucide-react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Checkbox } from "@harness-monorepo/ui/components/checkbox"
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@harness-monorepo/ui/components/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@harness-monorepo/ui/components/input-group"
import type { UberDirectKeysValues } from "@harness-monorepo/ui/lib/integrations"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface UberDirectKeysFormProps {
  /** Hands the keys over once, trimmed. Nothing else ever holds them: they are no prop of this form. */
  onSubmit: (keys: UberDirectKeysValues) => void
  /** The keys are being tried at Uber: the fields are locked and the button busy. */
  pending?: boolean
  /** Why the last keys were refused, in words. */
  error?: string
  /** The button's name where connecting mends or replaces a connection. */
  submitLabel?: string
  /** Leaves without sending anything. Absent where the form is all the card offers. */
  onCancel?: () => void
  messages?: UiMessages
}

const KEYS = ["customerId", "clientId", "clientSecret"] as const
type Key = (typeof KEYS)[number]

/**
 * The three keys of a shop's Uber Direct account, pasted. They order deliveries the shop pays for,
 * so the fields are uncontrolled, as the Asaas key's is: a controlled input writes its value into
 * the page's markup. The secret is masked until asked to be shown. Whether they are test keys is
 * the shopkeeper's to say — nothing in a key tells.
 */
export function UberDirectKeysForm({ onSubmit, pending = false, error, submitLabel, onCancel, messages = defaultMessages }: UberDirectKeysFormProps) {
  const text = messages.integrations.uberDirect
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const [complete, setComplete] = useState(false)
  const [shown, setShown] = useState(false)
  const [testMode, setTestMode] = useState(false)
  const typed = (key: Key) => form.current?.querySelector<HTMLInputElement>(`[data-key="${key}"]`)?.value.trim() ?? ""

  // Locking the fields drops the focus they had: a refusal hands it back to where the fix is typed.
  useEffect(() => {
    if (error && !pending) form.current?.querySelector("input")?.focus()
  }, [error, pending])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !KEYS.every(typed)) return
    setShown(false)
    onSubmit({ customerId: typed("customerId"), clientId: typed("clientId"), clientSecret: typed("clientSecret"), testMode })
  }

  return (
    <form ref={form} noValidate onSubmit={submit} aria-busy={pending || undefined} className="flex flex-col gap-4">
      {KEYS.map((key) => {
        const secret = key === "clientSecret"
        return (
          <Field key={key} data-invalid={error ? true : undefined} className="max-w-xl">
            <FieldLabel htmlFor={`${id}-${key}`}>{text.fields[key]}</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id={`${id}-${key}`}
                data-key={key}
                type={secret && !shown ? "password" : "text"}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                data-1p-ignore=""
                data-lpignore="true"
                data-bwignore="true"
                data-form-type="other"
                disabled={pending}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
                onChange={() => setComplete(KEYS.every((each) => typed(each) !== ""))}
              />
              {secret ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label={shown ? text.hideSecret : text.showSecret} aria-controls={`${id}-${key}`} disabled={pending} onClick={() => setShown(!shown)}>
                    {shown ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </Field>
        )
      })}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
      <FieldDescription id={`${id}-help`}>{text.keysHint}</FieldDescription>

      <Field orientation="horizontal">
        <Checkbox id={`${id}-test`} disabled={pending} checked={testMode} onCheckedChange={(checked) => setTestMode(checked)} aria-describedby={`${id}-test-help`} />
        <FieldContent>
          <FieldLabel htmlFor={`${id}-test`}>{text.testMode}</FieldLabel>
          <FieldDescription id={`${id}-test-help`}>{text.testModeHint}</FieldDescription>
        </FieldContent>
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !complete}>
          {pending ? text.connecting : (submitLabel ?? text.connectSubmit)}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            {text.replaceCancel}
          </Button>
        ) : null}
      </div>
    </form>
  )
}
