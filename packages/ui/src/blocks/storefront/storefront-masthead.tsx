// React
import type { CSSProperties, ReactNode } from "react"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"
import { cn } from "@harness-monorepo/ui/lib/utils"

// UI
import { Picture } from "@harness-monorepo/ui/components/picture"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"
import { BAND } from "./storefront-band"
import { MastheadHeight } from "./masthead-height"
import { StorefrontAccountDropdown, type StorefrontAccountDropdownItem } from "./storefront-account-dropdown"
import { StorefrontAccountLink } from "./storefront-account-link"
import { StorefrontCartLink } from "./storefront-cart-link"
import { StorefrontSearch, type StorefrontSearchScope } from "./storefront-search"

/** One entry of a site's menu: a named band, as an anchor. The screen builds them. */
export interface StorefrontMenuItem {
  id: string
  label: string
  href: string
}

export interface StorefrontMastheadProps {
  name: string
  logoUrl?: string | null
  homeHref: string
  /** Between the logo and the search: the "Entregar em" block, when the shop has one to draw. */
  deliverTo?: ReactNode
  /** See `StorefrontWindowProps` — the plain search goes by address, the live one as a node. */
  searchSlot?: ReactNode
  searchAction?: string
  searchValue?: string
  searchHidden?: Record<string, string>
  /** The "Buscar em" select's entries and its current one; see `StorefrontSearch`. */
  searchScopes?: readonly StorefrontSearchScope[]
  searchScope?: string
  cartHref?: string
  cartCount?: number
  /** Replaces the cart link: the web's live one, which follows the cart as it fills. */
  cartSlot?: ReactNode
  accountHref?: string
  /** The signed-in shopper's name; absent or null, the link invites them to sign in. */
  accountName?: string | null
  /**
   * A signed-in shopper's account pages and where "Sair" posts: with a name, the account opens them
   * as a menu (J21). Absent for a visitor, whose account is the link to sign in.
   */
  accountMenu?: { items: readonly StorefrontAccountDropdownItem[]; signOutAction: string }
  /** The signed-in shopper's conversations, between the account and the cart: the web's live one (K3). */
  conversationsSlot?: ReactNode
  /** A site's named bands, as anchors. A shop passes none. */
  menu?: readonly StorefrontMenuItem[]
  /** A site's button — its contact band. Kept out of `menu`, which would list it twice. */
  cta?: { label: string; href: string } | null
  /** The categories row, drawn inside the same slab. */
  categories?: ReactNode
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/** The top row as 5a and 5b draw it: 72px, one line. */
const ONE_LINE = "h-[72px]"

/**
 * With a search, a phone gives it a line of its own under the logo and the icons. Beside them it
 * got ~100px at 390px — less than its own scope and button, so the field was nothing and the button
 * was clipped. The one row comes back at `shop-md`, where the field has ~300px.
 */
const SEARCH_LINE_ON_A_PHONE = "flex-wrap gap-y-3 py-3 shop-md:h-[72px] shop-md:flex-nowrap shop-md:py-0"

/**
 * The top of the shop window: logo, then either a shop's search and links or a site's menu and
 * button, and the categories row under them.
 *
 * Drawn as the 5a/5b designs draw it: a 72px row with 28px between its parts, and the account and
 * the cart as words beside their marks. The search is the exception: the designs gave it every
 * pixel between the "Entregar em" block and the account link, which at 1280 was a 646px bar — half
 * the header — and the owner asked for it smaller, three times; it was capped at 22rem. On
 * 06/11/2026 the owner asked for the opposite, with a design to show it: the search is the header's
 * protagonist — up to 45rem, right after the logo, a quiet pill with the magnifier inside. On a
 * phone it keeps the line of its own, where it is the row.
 *
 * It sticks to the top of the page, and `MastheadHeight` measures it into `--shop-masthead-height`
 * on the window's root, for what sticks or scrolls below it — the product page's buy box — to read.
 */
export function StorefrontMasthead({
  name,
  logoUrl,
  homeHref,
  deliverTo,
  searchSlot,
  searchAction,
  searchValue = "",
  searchHidden,
  searchScopes,
  searchScope,
  cartHref,
  cartCount = 0,
  cartSlot,
  accountHref,
  accountName,
  accountMenu,
  conversationsSlot,
  menu = [],
  cta = null,
  categories,
  linkComponent: Link = AnchorLink,
  messages = defaultMessages,
}: StorefrontMastheadProps) {
  const text = messages.storefront
  const search =
    searchSlot ??
    (searchAction ? (
      <StorefrontSearch
        action={searchAction}
        value={searchValue}
        hidden={searchHidden}
        scopes={searchScopes}
        {...(searchScope ? { scope: searchScope } : {})}
        tone="panel"
        messages={messages}
      />
    ) : null)

  const nameInText = <span className="text-base font-semibold">{name}</span>

  return (
    /*
      ------------------------------------------------------------- 1 · header + 2 · the menu

      One painted block and not two bands, because they are one thing to look at: the shops this
      was measured against put the logo, the search and the menu on a single dark slab, and a
      menu painted in the page's own background reads as content that happens to be at the top.

      It is painted in `--shop-header`, which is the point of the column: the shopkeeper's panel
      has always had a "Cor do topo" field, and this is the band it names.

      One `<header>` wraps both, so the banner landmark is the whole slab: the menu is part of
      the shop's masthead, and a reader jumping to the banner should land on the thing that has
      the search and the categories in it, not on a strip with a logo.
    */
    <header
      className="sticky top-0 z-30 w-full"
      style={
        {
          backgroundColor: "var(--shop-header)",
          color: "var(--shop-on-header)",
        } as CSSProperties
      }
    >
      <div className={cn(BAND, "flex items-center gap-x-4 shop-lg:gap-x-7", search ? SEARCH_LINE_ON_A_PHONE : ONE_LINE)}>
        {/*
          The logo stands in for the name rather than sitting beside it — so it carries the name
          as its `alt`, and the link keeps an accessible name without the word being drawn twice.
          A shop with no logo yet falls back to the name as text: the masthead is never empty.
        */}
        {/* On a phone the icons sit at the far end of the logo's line; from `shop-md` the search's flex-1 does it. */}
        <Link href={homeHref} className={cn("flex shrink-0 items-center gap-2", search && "me-auto shop-md:me-0")}>
          {logoUrl ? (
            <Picture fallback={nameInText} src={logoUrl} alt={name} className="h-9 w-auto max-w-40 object-contain" />
          ) : (
            nameInText
          )}
        </Link>

        {/* Hidden on a phone, where the row has room for the search and the cart and no more. */}
        {deliverTo ? <div className="hidden shrink-0 shop-lg:block">{deliverTo}</div> : null}

        {/*
          Never autofocused: the header is on every page, and a caret that jumps into it puts a
          phone keyboard over the shop on every arrival. Moved below the icons on a phone by `order`
          alone, so the focus order stays logo, search, account, cart — the desktop's, where keyboards
          are. Without a search this is the empty flex-1 that pushes a site's menu to the right.
        */}
        <div className={cn("flex min-w-0 flex-1", search && "order-last basis-full shop-md:order-none shop-md:basis-0")}>
          {/* Up to 45rem of what the row leaves it, from its start; see the block's comment. */}
          {search ? <div className="flex w-full min-w-0 shop-md:max-w-[45rem]">{search}</div> : null}
        </div>

        {/*
          Hidden on a phone rather than folded into a drawer: the same names are in the footer,
          one swipe away, and a drawer is a script on a page that must read without one.
        */}
        {menu.length ? (
          <nav aria-label={text.siteMenu} className="hidden items-center gap-5 shop-sm:flex">
            {menu.map((entry) => (
              <Link key={entry.id} href={entry.href} className="text-sm font-medium opacity-90 hover:opacity-100">
                {entry.label}
              </Link>
            ))}
          </nav>
        ) : null}

        {/*
          A site's one call to action — its contact band, by name. Shown on a phone as well, where
          the menu is not: it is one button and it fits, and it is the reason the page exists.
        */}
        {cta ? (
          <Link
            href={cta.href}
            className="inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold"
            style={{ backgroundColor: "var(--shop-primary)", color: "var(--shop-on-primary)" }}
          >
            {cta.label}
          </Link>
        ) : null}

        {accountHref && accountName && accountMenu ? (
          <StorefrontAccountDropdown name={accountName} href={accountHref} items={accountMenu.items} signOutAction={accountMenu.signOutAction} messages={messages} />
        ) : accountHref ? (
          <StorefrontAccountLink href={accountHref} name={accountName ?? null} linkComponent={Link} messages={messages} />
        ) : null}
        {conversationsSlot}

        {cartSlot ?? (cartHref ? <StorefrontCartLink href={cartHref} count={cartCount} linkComponent={Link} messages={messages} /> : null)}
      </div>

      {categories ? (
        <div
          className="w-full border-t"
          style={{ borderColor: "color-mix(in oklab, var(--shop-on-header) 14%, transparent)" }}
        >
          <div className={BAND}>{categories}</div>
        </div>
      ) : null}
      <MastheadHeight />
    </header>
  )
}
