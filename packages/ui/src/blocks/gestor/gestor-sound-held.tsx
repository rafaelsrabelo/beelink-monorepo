// Libs
import { BellOffIcon } from "lucide-react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

/**
 * Says the browser holds the bell: until someone taps, an order would arrive in silence. Any tap on
 * the page turns it on, so the button does nothing of its own: it is there for whoever looks for one.
 */
export function GestorSoundHeld({ messages = defaultMessages }: { messages?: UiMessages }) {
  const text = messages.gestor.sound

  return (
    <div className="bg-destructive/10 text-foreground mx-4 mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-2 text-sm lg:mb-2">
      <BellOffIcon aria-hidden="true" className="text-destructive size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-56">
        <strong className="font-semibold">{text.held}</strong> {text.heldHint}
      </p>
      <Button type="button" variant="outline" className="h-11 font-semibold">
        {text.turnOn}
      </Button>
    </div>
  )
}
