"use client"

// Libs
import { BellOffIcon, BellRingIcon } from "lucide-react"

// UI
import { Button } from "@harness-monorepo/ui/components/button"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@harness-monorepo/ui/components/popover"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

export interface GestorSoundProps {
  on: boolean
  /** On, and kept silent by the browser until a tap. */
  held?: boolean
  onChange: (on: boolean) => void
  onTest: () => void
  messages?: UiMessages
}

/** The bell, always saying whether it is on. Turning it off takes a second tap: a brush of the bar must not silence the counter. */
export function GestorSound({ on, held = false, onChange, onTest, messages = defaultMessages }: GestorSoundProps) {
  const text = messages.gestor.sound
  const heard = on && !held
  const state = on ? (held ? text.silent : text.on) : text.off
  const Icon = heard ? BellRingIcon : BellOffIcon

  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant={heard ? "ghost" : "destructive"} className="h-11 gap-2 px-2.5 font-normal" />}>
        <Icon aria-hidden="true" className="size-5" />
        {/* A bell nobody would hear keeps its words on a phone: that is the state that loses an order. */}
        <span className={heard ? "max-sm:sr-only" : undefined}>{state}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="gap-3 p-4">
        <PopoverTitle>{state}</PopoverTitle>
        <PopoverDescription>{text.hint}</PopoverDescription>
        <Button type="button" variant="outline" className="h-11" onClick={() => onChange(!on)}>
          {on ? text.turnOff : text.turnOn}
        </Button>
        <Button type="button" variant="ghost" className="h-11" onClick={onTest} disabled={!on}>
          {text.test}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
