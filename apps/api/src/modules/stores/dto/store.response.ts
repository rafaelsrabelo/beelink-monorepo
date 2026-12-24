// Nest
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Types
import type {
  PaymentMethod,
  PublicStore,
  Store,
  StoreAddress,
  StoreCategory,
  StoreColorPreset,
  StoreColors,
  StoreLayoutSettings,
  StoreLayoutType,
  StoreSocialNetworks,
  StoreType,
  StorefrontRouteWords,
} from '@harness-monorepo/contracts';

// App
import { PublicAffiliatePagePlacementResponse } from '../../affiliates/dto/affiliate-page.response.js';
import { PublicCashbackResponse } from '../../cashback/dto/cashback.response.js';
import { PublicCustomDomainResponse } from '../../custom-domain/dto/custom-domain.response.js';
import { PublicOpeningResponse } from '../../opening/dto/opening.response.js';
import { PublicSectionResponse } from '../../page/dto/page.response.js';
import { PAYMENT_METHODS, STORE_LAYOUT_TYPES, STORE_TYPES } from '../stores.constants.js';

/** Documents the shapes for Swagger; the wire types themselves live in packages/contracts. */

export class StoreColorsResponse implements StoreColors {
  @ApiProperty({ example: '#F0F9FF' }) background!: string;
  @ApiProperty({ example: '#3B7AF7' }) primary!: string;
  @ApiProperty({ example: '#1A202C' }) footer!: string;
  @ApiProperty({ example: '#3B7AF7' }) header!: string;
}

export class StoreSocialNetworksResponse implements StoreSocialNetworks {
  @ApiProperty({ nullable: true, example: '5511999998888' }) whatsapp!: string | null;
  @ApiProperty({ nullable: true, example: 'minhaloja' }) instagram!: string | null;
  @ApiProperty({ nullable: true }) tiktok!: string | null;
  @ApiProperty({ nullable: true, description: 'A full profile URL.' }) spotify!: string | null;
  @ApiProperty({ nullable: true }) youtube!: string | null;
}

/** Owner-only: it never reaches a visitor, so it hangs off StoreResponse and not the public one. */
export class StoreAddressResponse implements StoreAddress {
  @ApiProperty({ nullable: true }) street!: string | null;
  @ApiProperty({ nullable: true }) number!: string | null;
  @ApiProperty({ nullable: true }) complement!: string | null;
  @ApiProperty({ nullable: true }) neighborhood!: string | null;
  @ApiProperty({ nullable: true }) city!: string | null;
  @ApiProperty({ nullable: true, example: 'SP' }) state!: string | null;
  @ApiProperty({ nullable: true, example: '01310930' }) zipCode!: string | null;
}

/** One palette the panel applies in one click. The list is a constant; see its own file for why. */
export class StoreColorPresetResponse implements StoreColorPreset {
  @ApiProperty({ example: 'azul-profissional' }) id!: string;
  @ApiProperty({ example: 'Azul Profissional' }) name!: string;
  @ApiProperty({ type: StoreColorsResponse }) colors!: StoreColorsResponse;
}

export class StoreCategoryResponse implements StoreCategory {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'alimentacao' }) slug!: string;
  @ApiProperty({ example: 'Alimentação' }) name!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ nullable: true, description: 'A lucide icon name, never a URL.' }) icon!: string | null;
  @ApiProperty({ nullable: true, example: '#3B7AF7' }) color!: string | null;
}

/**
 * The words this shop's own URLs are built from, resolved from its `RouteVocabulary`. A class and
 * not an inline object literal because Swagger would otherwise document it as `{}`, and the web
 * builds every storefront link out of these strings.
 */
export class StorefrontAccountTabsResponse {
  @ApiProperty({ example: 'pedidos' }) orders!: string;
  @ApiProperty({ example: 'favoritos' }) favorites!: string;
  @ApiProperty({ example: 'avaliacoes' }) reviews!: string;
  @ApiProperty({ example: 'cashback' }) cashback!: string;
  @ApiProperty({ example: 'perfil' }) profile!: string;
  @ApiProperty({ example: 'conversas' }) messages!: string;
}

export class StorefrontRouteWordsResponse implements StorefrontRouteWords {
  @ApiProperty({ example: 'produtos' }) products!: string;
  @ApiProperty({ example: 'categorias' }) categories!: string;
  @ApiProperty({ example: 'busca' }) search!: string;
  @ApiProperty({ example: 'carrinho' }) cart!: string;
  @ApiProperty({ example: 'entrar', description: 'Sign-in, and with ?modo=criar or ?modo=senha, sign-up and a new password.' })
  signIn!: string;
  @ApiProperty({ example: 'confirmar-email', description: "Where a shopper's confirmation link opens: ?token=…&voltar=…" })
  verifyEmail!: string;
  @ApiProperty({ example: 'nova-senha', description: "Where a shopper's new-password link opens: ?token=…&voltar=…" })
  resetPassword!: string;
  @ApiProperty({ example: 'conta' }) account!: string;
  @ApiProperty({ example: 'seja-afiliado' }) affiliateJoin!: string;
  @ApiProperty({ type: StorefrontAccountTabsResponse, description: "The account's tabs, each a third segment under it." })
  accountTabs!: StorefrontAccountTabsResponse;
}

/**
 * What `/stores/:slug/public` answers: everything the storefront renders and nothing more. Adding a
 * field here adds it to every shop page in Google's index, so the absences are deliberate.
 */
export class PublicStoreResponse implements PublicStore {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'padaria-do-bairro' }) slug!: string;

  @ApiProperty({
    type: StorefrontRouteWordsResponse,
    description: "Resolved from the shop's RouteVocabulary; every storefront link is built from it.",
  })
  routeWords!: StorefrontRouteWordsResponse;

  @ApiProperty({ example: 'Padaria do Bairro' }) name!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ enum: STORE_TYPES }) type!: StoreType;
  @ApiProperty({ nullable: true }) logoUrl!: string | null;
  @ApiProperty({ nullable: true, type: String, description: "The picture a browser draws in the shop's tab; null with none chosen, and the pages declare the logo." })
  faviconUrl!: string | null;
  @ApiProperty({ nullable: true, description: 'Shown when layoutType is BANNER.' })
  bannerImageUrl!: string | null;
  @ApiProperty({ enum: STORE_LAYOUT_TYPES }) layoutType!: StoreLayoutType;

  @ApiProperty({ type: StoreColorsResponse, description: 'Brand data — the storefront sets it as CSS variables.' })
  colors!: StoreColorsResponse;

  @ApiProperty({ type: StoreSocialNetworksResponse })
  socialNetworks!: StoreSocialNetworksResponse;

  @ApiProperty({ type: 'object', additionalProperties: true, description: 'StoreLayoutSettings' })
  layoutSettings!: StoreLayoutSettings;

  @ApiProperty({ enum: PAYMENT_METHODS, isArray: true, minItems: 1 })
  paymentMethods!: PaymentMethod[];

  @ApiProperty({ type: PublicCashbackResponse, nullable: true, description: 'Its cashback while switched on; null while off.' })
  cashback!: PublicCashbackResponse | null;

  @ApiPropertyOptional({ type: PublicAffiliatePagePlacementResponse, nullable: true, description: 'Where the shop window leads to its "Seja afiliado" page; absent or null while visitors do not see it.' })
  affiliatePage?: PublicAffiliatePagePlacementResponse | null;

  @ApiPropertyOptional({ type: PublicOpeningResponse, description: "Whether the shop takes orders now; on a shop's own public read alone." })
  opening?: PublicOpeningResponse;

  @ApiProperty({ nullable: true, type: String, example: '1234567890123456', description: "The shop's Meta Pixel ID, digits only; null with none saved." })
  metaPixelId!: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'G-AB12CD34EF', description: "The shop's GA4 measurement ID, `G-` and capital letters or digits; null with none saved." })
  googleAnalyticsId!: string | null;

  @ApiProperty({ nullable: true, type: PublicCustomDomainResponse, description: "The shop's own domain and where it stands; null with none saved." })
  customDomain!: PublicCustomDomainResponse | null;

  @ApiProperty({ type: [PublicSectionResponse], description: "The blocks the landing page is made of, in order." })
  sections!: PublicSectionResponse[];

  @ApiProperty({ required: false, enum: [true], description: "Only on the shop's public read, while its page is locked for want of payment: the window is off the air, and the answer keeps who the shop is and nothing it sells." })
  unavailable?: true;
}

/** The shop as its owner edits it in the panel. */
export class StoreResponse extends PublicStoreResponse implements Store {
  @ApiProperty({ format: 'uuid' }) ownerId!: string;

  @ApiProperty({ minimum: 7, maximum: 365, description: 'Days without a valid order before a customer reads as inactive.' })
  inactiveAfterDays!: number;

  @ApiProperty({ description: "Whether a customer's order is accepted by itself: at once when settled with the shop, once paid when charged online." })
  autoAcceptOrders!: boolean;

  @ApiProperty({ type: StoreAddressResponse })
  address!: StoreAddressResponse;

  @ApiProperty({ nullable: true, type: Number, description: 'Decimal degrees, geocoded server-side.' })
  latitude!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  longitude!: number | null;

  @ApiProperty({ nullable: true, type: StoreCategoryResponse })
  category!: StoreCategoryResponse | null;

  @ApiProperty({ nullable: true, type: String, example: '2026-11-16', description: "YYYY-MM-DD, Brasília's calendar: the first day the address may change again — once every 30 days. Null when it may change now." })
  slugChangeableOn!: string | null;

  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
