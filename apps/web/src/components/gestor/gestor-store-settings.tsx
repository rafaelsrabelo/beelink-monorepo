"use client"

// React
import { useState, type ReactNode } from "react"

// UI
import { GestorSettingsCard } from "@harness-monorepo/ui/blocks/gestor/gestor-settings-card"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Types
import type { Store } from "@harness-monorepo/contracts"

// App
import type { WebMessages } from "@/locales"
import { storeErrorCopy } from "@/components/store/store-error-copy"
import { toSettingsValues, toUpdatePayload, type StoreSettingsValues } from "@/components/store/store-payloads"
import { useChangeStore } from "@/services/stores/store-hooks"

export interface GestorStoreSettingsProps<K extends keyof StoreSettingsValues> {
  store: Store
  /** The one part of the shop's settings this card changes; the rest goes back as it is. */
  part: K
  /** What is wrong with it, said instead of saving. */
  issueOf?: (value: StoreSettingsValues[K]) => string | undefined
  fields: (value: StoreSettingsValues[K], onChange: (value: StoreSettingsValues[K]) => void, state: { pending: boolean; issue: string | undefined }) => ReactNode
  messages: UiMessages
  web: WebMessages
}

/** One part of the shop's settings in the manager: as saved, and what is changed until it is saved again. */
export function GestorStoreSettings<K extends keyof StoreSettingsValues>({ store, part, issueOf, fields, messages, web }: GestorStoreSettingsProps<K>) {
  const save = useChangeStore(store.slug)
  const [typed, setTyped] = useState<{ value: StoreSettingsValues[K] } | null>(null)
  const [issue, setIssue] = useState<string>()
  const value = typed ? typed.value : toSettingsValues(store)[part]

  return (
    <GestorSettingsCard
      onSubmit={() => {
        const wrong = issueOf?.(value)
        setIssue(wrong)
        if (wrong) return
        save.mutate((current) => toUpdatePayload(current, { ...toSettingsValues(current), [part]: value }), { onSuccess: () => setTyped(null) })
      }}
      pending={save.isPending}
      error={save.error ? (storeErrorCopy(save.error, web) ?? web.errors.UNKNOWN) : undefined}
      saved={save.isSuccess}
      messages={messages}
    >
      {fields(
        value,
        (next) => {
          if (save.error || save.isSuccess) save.reset()
          setIssue(undefined)
          setTyped({ value: next })
        },
        { pending: save.isPending, issue },
      )}
    </GestorSettingsCard>
  )
}
