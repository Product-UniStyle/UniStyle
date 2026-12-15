import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import Product from '../models/Product.js';
import { parseProductsFromCsv, slugify } from '../lib/sheetImport.js';
import { requireImportKey } from '../middleware/importAuth.js';
import { requireEditorOrAdmin } from '../middleware/auth.js';
import { buildShopPage } from '../lib/shopCatalog.js';
import { useWebpLinks } from '../lib/webp.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// The shop page needs the whole catalog to filter, count and sort, so the server
// keeps one copy in memory for a short while instead of asking the database on
// every visit. Edits made through this server clear it at once; edits that reach
// the database another way (another server copy, stock changes from orders)
// show up within CATALOG_TTL_MS.
const CATALOG_TTL_MS = 30 * 1000;
let catalogCache = null; // { at, promise }

function loadCatalog() {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.promise;
  const promise = Product.find({}, { __v: 0 }).sort({ createdAt: -1 }).lean().exec();
  catalogCache = { at: Date.now(), promise };
  promise.catch(() => { if (catalogCache?.promise === promise) catalogCache = null; });
  return promise;
}

export function clearCatalogCache() {
  catalogCache = null;
}

const colorSchema = z.object({ name: z.string().min(1), hex: z.string().min(1), images: z.array(z.string()).default([]) });

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  price: z.number().int().nonnegative(), // cents
  compareAt: z.number().int().nonnegative().optional(),
  category: z.string().min(1),
  institution: z.string().optional(),
  institutionType: z.enum(['university', 'school']).optional(),
  gender: z.array(z.enum(['men', 'women'])).optional(),
  images: z.array(z.string()).default([]),
  sizes: z.array(z.string()).default([]),
  colors: z.array(colorSchema).default([]),
  stock: z.number().int().nonnegative().default(0),
  featured: z.boolean().default(false),
  isAccessory: z.boolean().default(false),
  rating: z.number().min(0).max(5).optional(),
  reviewCount: z.number().int().nonnegative().optional(),
  badge: z.string().optional(),
});

const updateProductSchema = productSchema.partial();

async function uniqueSlug(name, excludeId) {
  const base = slugify(name);
  let slug = base;
  let i = 1;
  while (await Product.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    slug = `${base}-${++i}`;
  }
  return slug;
}

// POST /api/products/import-sheet
// Postman: Body -> form-data -> key "file" (type File) -> pick the CSV.
// Header: x-import-key: <IMPORT_API_KEY from .env>
// Query: ?write=true to actually commit. Without it, this only previews
// what would be imported (matches the CLI script's safe-by-default behavior).
router.post('/import-sheet', requireImportKey, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Use form-data with key "file".' });
    }

    const text = req.file.buffer.toString('utf8');
    const { products, warnings, totalRows } = parseProductsFromCsv(text);
    const write = req.query.write === 'true';

    if (!write) {
      return res.json({
        dryRun: true,
        totalRows,
        validProducts: products.length,
        skipped: totalRows - products.length,
        warnings,
        products,
      });
    }

    // Our own PNG/JPG photo links are saved as their WebP copies (made if missing).
    await useWebpLinks(products);

    let imported = 0;
    for (const product of products) {
      await Product.findOneAndUpdate(
        { slug: product.slug },
        { $set: product },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      imported++;
    }
    clearCatalogCache();

    res.json({
      dryRun: false,
      totalRows,
      validProducts: products.length,
      skipped: totalRows - products.length,
      imported,
      warnings,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/categories — distinct category values actually in use, plus
// which of those categories currently contain at least one accessory-flagged product,
// plus the distinct institution names in use, split by institutionType.
router.get('/categories', async (req, res, next) => {
  try {
    const [categories, accessoryCategories, universities, schools] = await Promise.all([
      Product.distinct('category'),
      Product.distinct('category', { isAccessory: true }),
      Product.distinct('institution', { institutionType: 'university' }),
      Product.distinct('institution', { institutionType: 'school' }),
    ]);
    res.json({
      categories: categories.filter(Boolean).sort(),
      accessoryCategories: accessoryCategories.filter(Boolean).sort(),
      universities: universities.filter(Boolean).sort(),
      schools: schools.filter(Boolean).sort(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/shop?gender=&category=&institution=&type=&color=&size=
//   &availability=&discount=&minPrice=&maxPrice=&search=&sort=&page=1&limit=24
// Lists are comma-separated. Returns one page of grid tiles (one per colour)
// plus the counts and options the shop sidebar shows. See lib/shopCatalog.js.
router.get('/shop', async (req, res, next) => {
  try {
    const products = await loadCatalog();
    res.json(buildShopPage(products, req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/products?category=&institution=&notInstitution=&gender=&search=&featured=true&page=1&limit=20
router.get('/', async (req, res, next) => {
  try {
    const { category, institution, notInstitution, gender, search, featured, page = 1, limit = 20 } = req.query;

    const where = {
      ...(category ? { category: String(category) } : {}),
      ...(institution ? { institution: String(institution) } : {}),
      ...(notInstitution !== undefined && institution === undefined ? { institution: { $ne: String(notInstitution) } } : {}),
      ...(gender ? { gender: String(gender) } : {}),
      ...(featured ? { featured: featured === 'true' } : {}),
      ...(search
        ? {
            $or: [
              { name: { $regex: String(search), $options: 'i' } },
              { description: { $regex: String(search), $options: 'i' } },
            ],
          }
        : {}),
    };

    const take = Math.min(Number(limit) || 20, 100);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

    const [products, total] = await Promise.all([
      Product.find(where).sort({ createdAt: -1 }).skip(skip).limit(take).lean(),
      Product.countDocuments(where),
    ]);

    res.json({ products, total, page: Number(page), limit: take });
  } catch (err) {
    next(err);
  }
});

// POST /api/products (editor or admin)
router.post('/', requireEditorOrAdmin, async (req, res, next) => {
  try {
    const data = productSchema.parse(req.body);
    const slug = await uniqueSlug(data.name);
    const product = await Product.create({ ...data, slug });
    clearCatalogCache();
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/products/:id (editor or admin)
router.patch('/:id', requireEditorOrAdmin, async (req, res, next) => {
  try {
    const data = updateProductSchema.parse(req.body);
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    if (data.name && data.name !== product.name) {
      data.slug = await uniqueSlug(data.name, product._id);
    }

    Object.assign(product, data);
    await product.save();
    clearCatalogCache();
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id (editor or admin)
router.delete('/:id', requireEditorOrAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    clearCatalogCache();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:slug
router.get('/:slug', async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

export default router;
