// Types
import type { Prisma } from '../../generated/prisma/client.js';

// App
import type { PromotionTargets } from './promotion-rules.js';

/**
 * What a promotion and a coupon name is checked alike: every product and every category is the
 * shop's own, read before the write — and one deleted between the read and the write is the
 * foreign key's to refuse, with the same answer.
 */

/** Whether every product and category named is of this shop: another's, or none at all, is one answer. */
export async function targetsAreTheShops(db: Prisma.TransactionClient, storeId: string, { productIds, categoryIds }: PromotionTargets): Promise<boolean> {
  const [products, categories] = await Promise.all([
    productIds.length > 0 ? db.product.count({ where: { storeId, id: { in: productIds } } }) : 0,
    categoryIds.length > 0 ? db.productCategory.count({ where: { storeId, id: { in: categoryIds } } }) : 0,
  ]);
  return products === productIds.length && categories === categoryIds.length;
}

/** A product or a category named was deleted between being checked and being written. */
export function isForeignKeyViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2003';
}

/** The rows a create writes for what it names; a replace deletes the old ones first. */
export function targetRowsOf({ productIds, categoryIds }: PromotionTargets) {
  return {
    products: { createMany: { data: productIds.map((productId) => ({ productId })) } },
    categories: { createMany: { data: categoryIds.map((categoryId) => ({ categoryId })) } },
  };
}
