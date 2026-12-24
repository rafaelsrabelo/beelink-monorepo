// Types
import type { UberPlace } from './uber-direct.client.js';

/** An address as the shop's or the order's columns hold it. */
export interface AddressParts {
  street: string | null;
  number: string | null;
  complement?: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
}

const filled = (value: string | null | undefined) => value?.trim() || null;

/** An address Uber can be sent to, or null when it lacks a part a courier needs. The neighbourhood rides with the street: Uber has no field for it. */
export function uberPlaceOf(address: AddressParts, point: UberPlace['point']): UberPlace | null {
  const [street, number, city, state, zipCode] = [address.street, address.number, address.city, address.state, address.zipCode].map(filled);
  if (!street || !number || !city || !state || !zipCode) return null;
  const neighborhood = filled(address.neighborhood);
  return { street: `${street}, ${number}${neighborhood ? ` - ${neighborhood}` : ''}`, complement: filled(address.complement), city, state: state.toUpperCase(), zipCode: zipCode.replace(/\D/g, ''), point };
}

/** What a shop's own columns are read by, and the place they make. */
export const SHOP_PLACE = { addressStreet: true, addressNumber: true, addressComplement: true, addressNeighborhood: true, addressCity: true, addressState: true, addressZipCode: true, latitude: true, longitude: true } as const;

interface ShopRow {
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressNeighborhood: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZipCode: string | null;
  latitude: { toNumber(): number } | null;
  longitude: { toNumber(): number } | null;
}

export function shopPlaceOf(shop: ShopRow): UberPlace | null {
  const point = shop.latitude && shop.longitude ? { latitude: shop.latitude.toNumber(), longitude: shop.longitude.toNumber() } : null;
  return uberPlaceOf({ street: shop.addressStreet, number: shop.addressNumber, complement: shop.addressComplement, neighborhood: shop.addressNeighborhood, city: shop.addressCity, state: shop.addressState, zipCode: shop.addressZipCode }, point);
}
