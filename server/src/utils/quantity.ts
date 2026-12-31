import { badRequest } from './apiError';

const EPS = 1e-6;

export interface QuantityRules {
  sellingUnit: string; // 'METRE' | 'PIECE'
  minQty: number;
  qtyIncrement: number;
}

/**
 * Validates a purchase/stock quantity against a product's selling rules.
 * - METRE: decimal quantities allowed (e.g. 2.5)
 * - PIECE: whole numbers only
 * - qty must be >= minQty and align to qtyIncrement steps from minQty.
 */
export function validateQuantity(rules: QuantityRules, qty: number): void {
  if (!Number.isFinite(qty) || qty <= 0) {
    throw badRequest('Quantity must be a positive number', 'QTY_INVALID');
  }
  if (rules.sellingUnit === 'PIECE' && !Number.isInteger(qty)) {
    throw badRequest('Piece items must be ordered in whole numbers', 'QTY_WHOLE');
  }
  if (qty < rules.minQty - EPS) {
    throw badRequest(`Minimum quantity is ${rules.minQty}`, 'QTY_BELOW_MIN');
  }
  const steps = (qty - rules.minQty) / rules.qtyIncrement;
  if (Math.abs(steps - Math.round(steps)) > 1e-4) {
    throw badRequest(`Quantity must increase in steps of ${rules.qtyIncrement}`, 'QTY_INCREMENT');
  }
}

/** Validates the rule fields themselves when saving a product. */
export function validateQuantityRules(sellingUnit: string, minQty: number, qtyIncrement: number): void {
  if (sellingUnit !== 'METRE' && sellingUnit !== 'PIECE') {
    throw badRequest('sellingUnit must be METRE or PIECE', 'UNIT_INVALID');
  }
  if (!Number.isFinite(minQty) || minQty <= 0) {
    throw badRequest('Minimum quantity must be greater than zero', 'MINQTY_INVALID');
  }
  if (sellingUnit === 'PIECE' && !Number.isInteger(minQty)) {
    throw badRequest('For PIECE items, minimum quantity must be a whole number', 'MINQTY_WHOLE');
  }
  if (!Number.isFinite(qtyIncrement) || qtyIncrement <= 0) {
    throw badRequest('Quantity increment must be greater than zero', 'INCREMENT_INVALID');
  }
  if (sellingUnit === 'PIECE' && !Number.isInteger(qtyIncrement)) {
    throw badRequest('For PIECE items, quantity increment must be a whole number', 'INCREMENT_WHOLE');
  }
}
