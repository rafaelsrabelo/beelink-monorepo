"use client"

// Next
import { useRouter, useSearchParams } from "next/navigation"

// UI
import { StoreOrdersFields } from "@harness-monorepo/ui/blocks/store/store-orders-fields"
import { StorePaymentMethodsFields } from "@harness-monorepo/ui/blocks/store/store-payment-methods-fields"
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@harness-monorepo/ui/components/tabs"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { AppLink } from "@/components/app-link"
import { OpeningScheduleLive } from "@/components/opening/opening-schedule-live"
import { StoreDeliveryTab } from "@/components/store/store-delivery-tab"
import { GESTOR_SETTINGS_TABS, gestorSettingsHrefOf, type GestorSettingsTab } from "@/lib/gestor-board"
import { useStore } from "@/services/stores/store-hooks"
import { GestorStoreSettings } from "./gestor-store-settings"

export interface GestorSettingsScreenProps {
  slug: string
  locale: string
  messages: UiMessages
  web: WebMessages
}

/**
 * The manager's settings (plan 2026-12-24--horario-e-gestor): the week's hours, accepting by itself,
 * the delivery and what is taken at the door — the same settings the full panel has, saved by the
 * same routes. A tab left with something typed keeps it, and the bell rings here as on the board.
 */
export function GestorSettingsScreen({ slug, locale, messages, web }: GestorSettingsScreenProps) {
  const text = messages.gestor.settings
  const router = useRouter()
  const asked = useSearchParams().get("aba")
  const tab = GESTOR_SETTINGS_TABS.find((known) => known === asked) ?? "horario"
  const store = useStore(slug)
  const labels: Record<GestorSettingsTab, string> = { horario: messages.opening.tab, pedidos: messages.store.settings.tabOrders, entrega: messages.delivery.tab, pagamento: messages.store.settings.tabPayment }

  if (store.isPending) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-10 w-full max-w-lg" />
        <Skeleton className="h-96 w-full max-w-4xl rounded-xl" />
      </div>
    )
  }

  if (!store.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-destructive text-sm">
          {text.failed}
        </p>
        <Button type="button" variant="outline" onClick={() => void store.refetch()}>
          {text.retry}
        </Button>
      </div>
    )
  }

  const shared = { store: store.data, messages, web }

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-bold">{text.title}</h1>
        <p className="text-shell-muted text-sm">{text.description}</p>
      </header>

      <Tabs value={tab} onValueChange={(next) => router.replace(gestorSettingsHrefOf(slug, next as GestorSettingsTab) as Parameters<typeof router.replace>[0])}>
        <TabsList className="no-scrollbar w-full justify-start overflow-x-auto">
          {GESTOR_SETTINGS_TABS.map((key) => (
            <TabsTrigger key={key} value={key}>
              {labels[key]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="horario" keepMounted className="pt-3">
          <OpeningScheduleLive slug={slug} messages={messages} />
        </TabsContent>
        <TabsContent value="pedidos" keepMounted className="pt-3">
          <GestorStoreSettings {...shared} part="orders" fields={(value, onChange, { pending }) => <StoreOrdersFields value={value} onChange={onChange} disabled={pending} messages={messages} />} />
        </TabsContent>
        <TabsContent value="entrega" keepMounted className="pt-3">
          <StoreDeliveryTab store={store.data} locale={locale} messages={messages} />
        </TabsContent>
        <TabsContent value="pagamento" keepMounted className="pt-3">
          <GestorStoreSettings
            {...shared}
            part="paymentMethods"
            issueOf={(value) => (value.length ? undefined : messages.validation.paymentMethodsMin)}
            fields={(value, onChange, { pending, issue }) => <StorePaymentMethodsFields value={value} onChange={onChange} error={issue ? { message: issue } : undefined} disabled={pending} messages={messages} />}
          />
        </TabsContent>
      </Tabs>

      <p className="text-shell-muted text-sm">
        {text.more}{" "}
        <AppLink href={`/admin/${slug}/store`} className="text-foreground underline underline-offset-4">
          {text.moreLink}
        </AppLink>
      </p>
    </div>
  )
}
