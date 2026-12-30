import { Router } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import CartItem from '../models/CartItem.js';
import Order from '../models/Order.js';
import { requireAuth } from '../middleware/auth.js';
import { CURRENCY, calculateTotals, isValidPromo } from '../lib/pricing.js';

const router = Router();
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

const addressSchema = z.object({
  fullName: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().optional(),
  postalCode: z.string().min(1),
  country: z.string().min(2),
  phone: z.string().min(1),
});

const checkoutSchema = z.object({
  shippingAddress: addressSchema,
  // Cart line ids the user checked on the cart page. Omitted/empty means "check out
  // everything currently in the cart" (kept for backward compatibility).
  itemIds: z.array(z.string().length(24)).optional(),
  shippingMethod: z.enum(['standard', 'express']).default('standard'),
  promoCode: z.string().trim().toUpperCase().optional(),
  // The total (fils) the customer was shown. If ours differs, we stop instead of charging.
  expectedTotal: z.number().int().optional(),
});

// POST /api/checkout/create-session
// Reads the user's current cart, creates a pending Order, and either redirects to Stripe
// (when STRIPE_SECRET_KEY is configured) or finalizes the order directly (pre-Stripe stub).
router.post('/create-session', requireAuth, async (req, res, next) => {
  try {
    const data = checkoutSchema.parse(req.body);

    const cartFilter = { userId: req.user.id };
    if (data.itemIds?.length) cartFilter._id = { $in: data.itemIds };

    const cartItems = await CartItem.find(cartFilter).populate('productId');

    if (cartItems.length === 0) {
      return res.status(400).json({ error: data.itemIds?.length ? 'Selected items not found in cart' : 'Cart is empty' });
    }

    if (data.promoCode && !isValidPromo(data.promoCode)) {
      return res.status(400).json({ error: 'Invalid promo code' });
    }

    const totals = calculateTotals({
      subtotal: cartItems.reduce((sum, item) => sum + item.productId.price * item.quantity, 0),
      shippingMethod: data.shippingMethod,
      promoCode: data.promoCode,
    });

    if (data.expectedTotal !== undefined && data.expectedTotal !== totals.total) {
      return res.status(409).json({ error: 'The price of your order has changed. Please refresh the page and check the new total.' });
    }

    // Create a PENDING order first so we have a record even if the user abandons checkout
    const order = await Order.create({
      userId: req.user.id,
      total: totals.total,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingCost: totals.shipping,
      tax: totals.tax,
      shippingMethod: data.shippingMethod,
      promoCode: data.promoCode,
      shippingAddress: data.shippingAddress,
      items: cartItems.map((item) => ({
        productId: item.productId._id,
        quantity: item.quantity,
        size: item.size,
        color: item.color,
        price: item.productId.price,
      })),
      cartItemIds: cartItems.map((item) => item._id),
    });

    if (!stripe) {
      // No Stripe keys configured yet — finalize the order directly so the rest of the
      // app (orders, cart clearing) works end-to-end. Replace with the Stripe branch
      // below once STRIPE_SECRET_KEY is set.
      order.status = 'PAID';
      await order.save();
      await CartItem.deleteMany({ _id: { $in: order.cartItemIds } });

      return res.json({
        orderId: order.id,
        redirectUrl: `/account?order=success&orderId=${order.id}`,
      });
    }

    const line_items = cartItems.map((item) => ({
      price_data: {
        currency: CURRENCY,
        product_data: {
          name: item.productId.name,
          images: item.productId.images?.slice(0, 1) ?? [],
          metadata: { size: item.size ?? '', color: item.color ?? '' },
        },
        unit_amount: item.productId.price, // fils
      },
      quantity: item.quantity,
    }));

    const addCharge = (name, amount) => {
      if (amount > 0) {
        line_items.push({
          price_data: { currency: CURRENCY, product_data: { name }, unit_amount: amount },
          quantity: 1,
        });
      }
    };
    addCharge(data.shippingMethod === 'express' ? 'Express Shipping' : 'Standard Shipping', totals.shipping);
    addCharge('Tax', totals.tax);

    // Stripe has no negative line items, so the promo goes in as a one-time coupon.
    let discounts;
    if (totals.discount > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: totals.discount,
        currency: CURRENCY,
        duration: 'once',
        max_redemptions: 1,
        name: data.promoCode,
      });
      discounts = [{ coupon: coupon.id }];
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items,
      ...(discounts && { discounts }),
      customer_email: req.user.email,
      success_url: `${process.env.CLIENT_URL}/account?order=success&orderId=${order.id}`,
      cancel_url: `${process.env.CLIENT_URL}/checkout?cancelled=true`,
      metadata: { orderId: order.id, userId: req.user.id },
    });

    order.stripeSessionId = session.id;
    await order.save();

    res.json({ url: session.url, orderId: order.id });
  } catch (err) {
    next(err);
  }
});

// POST /api/checkout/webhook
// Stripe calls this directly. Must use the raw body (configured in server.js).
// This is what actually marks an order PAID and clears the cart — never trust the client for this.
router.post('/webhook', async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Stripe is not configured' });

  const sig = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const { orderId } = session.metadata;

    try {
      const order = await Order.findByIdAndUpdate(orderId, { status: 'PAID' });
      // Clear only the cart lines this order was built from, so items the user
      // didn't select for checkout stay in their cart.
      if (order?.cartItemIds?.length) {
        await CartItem.deleteMany({ _id: { $in: order.cartItemIds } });
      }
    } catch (err) {
      console.error('Failed to finalize order after payment:', err);
    }
  }

  res.json({ received: true });
});

export default router;
