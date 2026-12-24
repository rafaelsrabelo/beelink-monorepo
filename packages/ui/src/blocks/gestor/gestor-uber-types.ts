/** The call for an Uber courier, in the words and amounts the screen already wrote. */
export interface GestorUberDeliveryView {
  /** "Entregador indo até a loja". */
  status: string
  /** A courier is still coming, or on their way. */
  active: boolean
  /** Active, and not yet with the order: past it Uber refuses to cancel. */
  cancellable: boolean
  /** What Uber charges, when they arrive, who they are: one line each. */
  facts: readonly string[]
  /** `tel:` of the courier; null until there is one. */
  phoneHref: string | null
  trackingHref: string | null
  testMode: boolean
}

/** What keeps a courier from being called, with where to mend it when that is the shop's to do. */
export interface GestorUberNote {
  text: string
  href?: string
  linkLabel?: string
}

/** The price just seen: what is called is called at it. */
export interface GestorUberQuoteView {
  /** "R$ 12,90". */
  fee: string
  /** "R$ 12,90, chega em cerca de 30 min". */
  text: string
}
