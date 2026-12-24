// UI
import { TabsList, TabsTrigger } from "@harness-monorepo/ui/components/tabs"

// Locales
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import type { StoreSettingsExtraTab } from "./store-settings-form.types"

export interface StoreSettingsTabsProps {
  extraTabs: readonly StoreSettingsExtraTab[]
  messages: UiMessages
}

/**
 * The settings' row of tabs. Scrolls sideways on a narrow screen, with no bar: a classic scrollbar
 * takes its height out of the row and cuts the tabs, and `overflow-x-auto` turns the other axis to
 * auto as well — the row's content measures a pixel taller than the row, a thumb beside the last
 * tab on a wide one.
 */
export function StoreSettingsTabs({ extraTabs, messages }: StoreSettingsTabsProps) {
  const text = messages.store.settings

  return (
    <TabsList className="no-scrollbar w-full justify-start overflow-x-auto">
      <TabsTrigger value="identity">{text.tabIdentity}</TabsTrigger>
      <TabsTrigger value="address">{text.tabAddress}</TabsTrigger>
      <TabsTrigger value="social">{text.tabSocial}</TabsTrigger>
      <TabsTrigger value="payment">{text.tabPayment}</TabsTrigger>
      <TabsTrigger value="orders">{text.tabOrders}</TabsTrigger>
      <TabsTrigger value="customers">{text.tabCustomers}</TabsTrigger>
      {extraTabs.map((extra) => (
        <TabsTrigger key={extra.value} value={extra.value}>
          {extra.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}
