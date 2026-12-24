// UI
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { OpeningScheduleLive } from "@/components/opening/opening-schedule-live"
import { OpeningStatusLive } from "@/components/opening/opening-status-live"

export interface StoreOpeningTabProps {
  slug: string
  locale: string
  messages: UiMessages
}

/** The store settings' hours tab: how the shop stands now, its switch, and the week under them. */
export function StoreOpeningTab({ slug, locale, messages }: StoreOpeningTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <OpeningStatusLive slug={slug} locale={locale} messages={messages} />
      <OpeningScheduleLive slug={slug} messages={messages} />
    </div>
  )
}
