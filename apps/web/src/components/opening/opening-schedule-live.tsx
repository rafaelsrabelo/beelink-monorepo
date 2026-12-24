"use client"

// React
import { useState } from "react"

// UI
import { OpeningScheduleForm } from "@harness-monorepo/ui/blocks/opening/opening-schedule-form"
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import type { OpeningFormIssues, OpeningFormValues } from "@harness-monorepo/ui/lib/opening"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { openingErrorOf, openingFormOf, openingPayloadOf } from "@/lib/opening-form"
import { useOpening, useSaveOpeningSchedule } from "@/services/opening/opening-hooks"
import { OpeningError } from "@/services/opening/opening-requests"

export interface OpeningScheduleLiveProps {
  slug: string
  messages: UiMessages
}

const NO_ISSUES: OpeningFormIssues = {}

/** The week's hours as saved, and what is typed until it is saved again: the settings' tab and the manager's sheet are this one. */
export function OpeningScheduleLive({ slug, messages }: OpeningScheduleLiveProps) {
  const text = messages.opening
  const opening = useOpening(slug)
  const save = useSaveOpeningSchedule(slug)
  const [typed, setTyped] = useState<OpeningFormValues | null>(null)
  const [issues, setIssues] = useState<OpeningFormIssues>(NO_ISSUES)

  if (opening.isPending) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-4">
        <span className="sr-only">{text.status.loading}</span>
        <Skeleton aria-hidden="true" className="h-5 w-full max-w-md" />
        <Skeleton aria-hidden="true" className="h-96 w-full rounded-xl" />
      </div>
    )
  }
  if (!opening.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-destructive text-sm">
          {text.failed}
        </p>
        <Button type="button" variant="outline" onClick={() => void opening.refetch()}>
          {text.retry}
        </Button>
      </div>
    )
  }

  const value = typed ?? openingFormOf(opening.data)

  return (
    <OpeningScheduleForm
      value={value}
      onChange={(next) => {
        if (save.error || save.isSuccess) save.reset()
        setIssues(NO_ISSUES)
        setTyped(next)
      }}
      onSubmit={() => {
        const read = openingPayloadOf(value, text.form)
        if ("issues" in read) return setIssues(read.issues)
        save.mutate(read.payload, { onSuccess: () => setTyped(null) })
      }}
      issues={issues}
      pending={save.isPending}
      error={save.error ? openingErrorOf(save.error instanceof OpeningError ? save.error.errorCode : "UNKNOWN", text.errors) : undefined}
      saved={save.isSuccess}
      messages={messages}
    />
  )
}
