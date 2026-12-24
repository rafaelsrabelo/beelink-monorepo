"use client"

// React
import { useState } from "react"

// UI
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@harness-monorepo/ui/components/sheet"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { OpeningScheduleLive } from "@/components/opening/opening-schedule-live"
import { OpeningStatusLive } from "@/components/opening/opening-status-live"

export interface GestorOpeningProps {
  slug: string
  locale: string
  messages: UiMessages
}

/** Opening and closing the shop from the counter, and its week's hours in a sheet: neither leaves the board, whose bell keeps ringing. */
export function GestorOpening({ slug, locale, messages }: GestorOpeningProps) {
  const [hours, setHours] = useState(false)

  return (
    <>
      <OpeningStatusLive slug={slug} onHours={() => setHours(true)} locale={locale} messages={messages} />
      <Sheet open={hours} onOpenChange={(open: boolean) => setHours(open)}>
        <SheetContent side="right" closeLabel={messages.gestor.order.close} className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          <SheetHeader className="border-b px-5 pt-5 pb-3">
            <SheetTitle className="text-lg">{messages.opening.status.hours}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <OpeningScheduleLive slug={slug} messages={messages} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
