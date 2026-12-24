"use client"

// UI
import { IntegrationsFailed } from "@harness-monorepo/ui/blocks/integrations/integrations-failed"
import { IntegrationsSkeleton } from "@harness-monorepo/ui/blocks/integrations/integrations-skeleton"
import { UberDirectCard } from "@harness-monorepo/ui/blocks/integrations/uber-direct-card"
import { UberDirectGuide } from "@harness-monorepo/ui/blocks/integrations/uber-direct-guide"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { AppLink } from "@/components/app-link"
import { IntegrationFrame } from "@/components/integrations/integration-frame"
import { gestorSettingsHrefOf } from "@/lib/gestor-board"
import { INTEGRATION_LOGOS, integrationPagesOf } from "@/lib/integration-pages"
import { UBER_DIRECT_HOME, uberDirectCardOf, uberDirectErrorOf } from "@/lib/uber-direct-form"
import { IntegrationError } from "@/services/integrations/integration-requests"
import { useConnectUberDirect, useDisconnectUberDirect, useUberDirectConnection } from "@/services/integrations/uber-direct-hooks"

export interface UberDirectScreenProps {
  slug: string
  messages: UiMessages
}

/** Uber's own page among the Integrations: the shop's Uber Direct account, by the three keys its owner pastes, and how to get them. */
export function UberDirectScreen({ slug, messages }: UberDirectScreenProps) {
  const text = messages.integrations
  const back = { href: integrationPagesOf(slug).list, label: text.title }
  const connection = useUberDirectConnection(slug)
  const { connect, isPending, refusal, connected, forget } = useConnectUberDirect(slug)
  const disconnect = useDisconnectUberDirect(slug)

  // Until the card is there to title the page, a reader is still told which page this is.
  const untitled = <h1 className="sr-only">{text.uberDirect.title}</h1>
  if (connection.isPending) return <IntegrationFrame back={back} result={null}>{untitled}<IntegrationsSkeleton /></IntegrationFrame>
  if (connection.isError) return <IntegrationFrame back={back} result={null}>{untitled}<IntegrationsFailed onRetry={() => void connection.refetch()} messages={messages} /></IntegrationFrame>

  const view = uberDirectCardOf(connection.data)

  return (
    <IntegrationFrame back={back} result={connected && view.status === "CONNECTED" ? { tone: "done", message: text.uberDirect.connectedNotice } : null}>
      <UberDirectCard
        headingAs="h1"
        logoSrc={INTEGRATION_LOGOS.UBER_DIRECT}
        view={view}
        deliveryHref={gestorSettingsHrefOf(slug, "entrega")}
        onConnect={(keys) => {
          if (disconnect.isError) disconnect.reset()
          connect(keys)
        }}
        connecting={isPending}
        connectError={refusal ? uberDirectErrorOf(refusal, text.uberDirect.errors) : undefined}
        onReplaceCancel={forget}
        onDisconnect={() => disconnect.mutate(undefined, { onSuccess: forget })}
        disconnecting={disconnect.isPending}
        disconnectError={disconnect.isError ? uberDirectErrorOf(disconnect.error instanceof IntegrationError ? disconnect.error.errorCode : "UNKNOWN", text.uberDirect.errors) : undefined}
        linkComponent={AppLink}
        messages={messages}
      />
      <UberDirectGuide uberHref={UBER_DIRECT_HOME} messages={messages} />
    </IntegrationFrame>
  )
}
