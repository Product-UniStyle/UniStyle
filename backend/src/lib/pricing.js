// The one place the amount charged is worked out. All money is in fils (100 = 1 AED).
// app/src/lib/pricing.ts shows the same numbers to the customer: change both together.
export const CURRENCY = 'aed';

const TAX_PERCENT = 8;
const FREE_SHIPPING_OVER = 10000;
const STANDARD_SHIPPING = 800;
const EXPRESS_SHIPPING = 1500;
const PROMO_PERCENT = { SAVE10: 10 };

export function isValidPromo(code) {
  return Object.hasOwn(PROMO_PERCENT, code);
}

export function calculateTotals({ subtotal, shippingMethod = 'standard', promoCode }) {
  const discount = promoCode ? Math.round((subtotal * PROMO_PERCENT[promoCode]) / 100) : 0;
  let shipping = subtotal > FREE_SHIPPING_OVER ? 0 : STANDARD_SHIPPING;
  if (shippingMethod === 'express') shipping = EXPRESS_SHIPPING;
  const tax = Math.round(((subtotal - discount) * TAX_PERCENT) / 100);
  return { subtotal, discount, shipping, tax, total: subtotal - discount + shipping + tax };
}
