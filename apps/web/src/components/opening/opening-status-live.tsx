"use client"

// React
import { useState } from "react"

// UI
import { OpeningStatus } from "@harness-monorepo/ui/blocks/opening/opening-status"
import { openingDetailOf } from "@harness-monorepo/ui/lib/opening"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Types
import type { OpeningSwitchPayload } from "@harness-monorepo/contracts"

// App
import { openingErrorOf } from "@/lib/opening-form"
import { useOpening, useSwitchOpening } from "@/services/opening/opening-hooks"
import { OpeningError } from "@/services/opening/opening-requests"

export interface OpeningStatusLiveProps {
  slug: string
  /** Shows the week's hours; absent where they are on the page already. */
  onHours?: () => void
  className?: string
  locale: string
  messages: UiMessages
}

/**
 * The shop's switch. Closing always asks for how long. Opening asks only outside the hours, and it is
 * the API that knows: a shop closed by hand is opened straight, and the question comes if it is refused.
 */
export function OpeningStatusLive({ slug, onHours, className, locale, messages }: OpeningStatusLiveProps) {
  const opening = useOpening(slug)
  const turn = useSwitchOpening(slug)
  const [asking, setAsking] = useState<"OPEN" | "CLOSED" | null>(null)
  const data = opening.data

  function send(payload: OpeningSwitchPayload) {
    setAsking(null)
    turn.mutate(payload, {
      onError: (error) => {
        if (payload.to !== "OPEN" || payload.minutes || !(error instanceof OpeningError) || error.errorCode !== "OPENING_DURATION_REQUIRED") return
        turn.reset()
        setAsking("OPEN")
      },
    })
  }

  function press() {
    if (!data) return
    turn.reset()
    if (data.now.open) setAsking("CLOSED")
    else if (data.override === "CLOSED") send({ to: "OPEN" })
    else setAsking("OPEN")
  }

  const refusal = turn.error ? openingErrorOf(turn.error instanceof OpeningError ? turn.error.errorCode : "UNKNOWN", messages.opening.errors) : undefined

  return (
    <OpeningStatus
      open={data ? data.now.open : null}
      detail={data ? openingDetailOf(data.now, new Date(), locale, messages) : ""}
      scheduled={data?.scheduled ?? false}
      asking={asking}
      onPress={press}
      onTurn={send}
      onCancel={() => setAsking(null)}
      {...(onHours ? { onHours } : {})}
      {...(className ? { className } : {})}
      pending={turn.isPending}
      error={refusal ?? (opening.isError && !data ? messages.opening.failed : undefined)}
      messages={messages}
    />
  )
}
