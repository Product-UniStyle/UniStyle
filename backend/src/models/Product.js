import mongoose from 'mongoose';

const colorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  hex: { type: String, required: true },
  images: { type: [String], default: [] },
}, { _id: false });

const productSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true }, // cents
  compareAt: Number, // cents
  category: { type: String, required: true },
  institution: { type: String, default: '' },
  institutionType: { type: String, enum: ['university', 'school'], default: 'university' },
  gender: { type: [String], enum: ['men', 'women'], default: [] },
  images: { type: [String], default: [] },
  sizes: { type: [String], default: [] },
  colors: { type: [colorSchema], default: [] },
  stock: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  isAccessory: { type: Boolean, default: false },
  rating: Number,
  reviewCount: { type: Number, default: 0 },
  badge: String,
  countdownEnd: Date,
}, { timestamps: true });

// The product lists read newest-first, often narrowed to one institution,
// category or the featured ones; these let the database jump straight to them
// instead of reading and sorting every product each time.
productSchema.index({ createdAt: -1 });
productSchema.index({ institution: 1, createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ featured: 1, createdAt: -1 });

export default mongoose.model('Product', productSchema);
