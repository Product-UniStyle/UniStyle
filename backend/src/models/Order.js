import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true },
  size: String,
  color: String,
  price: { type: Number, required: true }, // cents, price at time of purchase
}, { _id: false });

const addressSnapshotSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  line1: { type: String, required: true },
  line2: String,
  city: { type: String, required: true },
  state: String,
  postalCode: { type: String, required: true },
  country: { type: String, required: true },
  phone: String,
}, { _id: false });

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: {
    type: String,
    enum: ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'],
    default: 'PENDING',
  },
  total: { type: Number, required: true }, // fils, the full amount charged
  // How the total was made up (fils). Missing on orders placed before this was added.
  subtotal: Number,
  discount: Number,
  shippingCost: Number,
  tax: Number,
  shippingMethod: { type: String, enum: ['standard', 'express'] },
  promoCode: String,
  stripeSessionId: { type: String, unique: true, sparse: true },
  shippingAddress: { type: addressSnapshotSchema, required: true },
  items: { type: [orderItemSchema], default: [] },
  // Which CartItem docs this order was built from — kept so the Stripe webhook can
  // remove exactly those lines from the cart, leaving items the user didn't select
  // for checkout untouched.
  cartItemIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  // Delivery OTP verification: admin sends a one-time code to the customer,
  // customer reads it out, admin enters it to confirm delivery in person.
  deliveryOtpHash: String,
  deliveryOtpExpiresAt: Date,
  deliveryVerifiedAt: Date,
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);
