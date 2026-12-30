// Shows the customer the same amounts the server charges.
// backend/src/lib/pricing.js is what actually gets charged: change both together.
const TAX_PERCENT = 8;
const FREE_SHIPPING_OVER = 10000;
const STANDARD_SHIPPING = 800;
const EXPRESS_SHIPPING = 1500;
const PROMO_PERCENT = 10;

export type ShippingMethod = 'standard' | 'express';

// Takes and returns AED, but works in whole fils so rounding matches the server.
export function promoDiscount(subtotal: number): number {
  return Math.round((Math.round(subtotal * 100) * PROMO_PERCENT) / 100) / 100;
}

export function calculateTotals(subtotalAed: number, discountAed: number, method: ShippingMethod) {
  const subtotal = Math.round(subtotalAed * 100);
  const discount = Math.round(discountAed * 100);
  const standardShipping = subtotal > FREE_SHIPPING_OVER ? 0 : STANDARD_SHIPPING;
  const shipping = method === 'express' ? EXPRESS_SHIPPING : standardShipping;
  const tax = Math.round(((subtotal - discount) * TAX_PERCENT) / 100);
  const totalFils = subtotal - discount + shipping + tax;
  return { shipping: shipping / 100, tax: tax / 100, total: totalFils / 100, totalFils };
}
