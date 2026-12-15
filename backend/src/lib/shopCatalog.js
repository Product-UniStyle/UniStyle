// The shop page's filtering, counting, sorting and paging, done on the server.
// These rules are a straight port of what ShopPage.tsx used to do in the browser
// after downloading the whole catalog, so results stay the same — the browser now
// only receives the one page of tiles it shows, plus the sidebar counts.

export const CLOTHING_ORDER = ['Hoodie', 'Sweatshirt', 'T-Shirt', 'Bottoms', 'Caps'];
export const DISCOUNT_TIERS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const SORTS = new Set(['bestselling', 'price-asc', 'price-desc']);
const MAX_PAGE_SIZE = 60;

// Prices are stored in cents with `price` = what the customer pays and
// `compareAt` = the crossed-out price, exactly as productAdapter.ts reads them.
function listPrice(p) { return p.compareAt ? p.compareAt / 100 : p.price / 100; }
function salePrice(p) { return p.compareAt ? p.price / 100 : undefined; }
export function effectivePrice(p) { return salePrice(p) || listPrice(p); }
export function discountPercent(p) {
  const sale = salePrice(p);
  const list = listPrice(p);
  return sale && sale < list ? ((list - sale) / list) * 100 : 0;
}
const inStock = p => p.stock > 0;
const typeOf = p => p.institutionType ?? 'university';

const list = value => (value ? String(value).split(',').map(s => s.trim()).filter(Boolean) : []);
const num = value => {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

// Everything the sidebar lists comes from the whole catalog, not the filtered
// result, the same way the page computed it before.
function catalogOptions(products) {
  const unique = values => Array.from(new Set(values.filter(Boolean)));
  const categories = unique(products.map(p => p.category)).sort();
  const accessoryCategories = unique(products.filter(p => p.isAccessory).map(p => p.category));
  const universities = unique(products.filter(p => typeOf(p) === 'university').map(p => p.institution)).sort();
  const schools = unique(products.filter(p => p.institutionType === 'school').map(p => p.institution)).sort();

  const sizes = unique(products.flatMap(p => p.sizes ?? [])).sort((a, b) => {
    const ai = SIZE_ORDER.indexOf(a);
    const bi = SIZE_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  const colorMap = new Map();
  products.forEach(p => p.colors?.forEach(c => { if (!colorMap.has(c.name)) colorMap.set(c.name, c.hex); }));
  const colors = Array.from(colorMap, ([name, hex]) => ({ name, hex }));

  const prices = products.map(effectivePrice);
  const maxPrice = Math.ceil(Math.max(...prices, 200));
  const minPrice = products.length > 0 ? Math.floor(Math.min(...prices)) : 0;

  const rank = new Map();
  [...CLOTHING_ORDER.filter(c => categories.includes(c)), ...categories.filter(c => !CLOTHING_ORDER.includes(c))]
    .forEach((c, i) => rank.set(c, i));

  return { categories, accessoryCategories, universities, schools, sizes, colors, minPrice, maxPrice, rank };
}

export function readShopQuery(query, accessoryCategories) {
  const rawCategories = list(query.category);
  const categories = rawCategories.includes('Accessories')
    ? Array.from(new Set([...rawCategories.filter(c => c !== 'Accessories'), ...accessoryCategories]))
    : rawCategories;
  const type = query.type === 'university' || query.type === 'school' ? query.type : null;
  const sort = SORTS.has(query.sort) ? query.sort : 'bestselling';
  const minPrice = num(query.minPrice);
  const maxPrice = num(query.maxPrice);
  return {
    genders: list(query.gender),
    categories,
    institutions: list(query.institution),
    type,
    colors: list(query.color),
    sizes: list(query.size),
    availability: list(query.availability),
    discounts: list(query.discount),
    price: minPrice !== undefined || maxPrice !== undefined ? [minPrice ?? -Infinity, maxPrice ?? Infinity] : null,
    search: String(query.search ?? '').trim().slice(0, 100).toLowerCase(),
    sort,
    page: Math.max(1, Math.floor(num(query.page) ?? 1)),
    limit: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(num(query.limit) ?? 24))),
  };
}

// Applies every filter except the one named in `skip`, so each sidebar group can
// count what you'd get by changing only that group.
function applyFilters(products, f, skip) {
  let r = products;
  if (skip !== 'gender' && f.genders.length) r = r.filter(p => p.gender?.some(g => f.genders.includes(g)));
  if (skip !== 'category' && f.categories.length) r = r.filter(p => f.categories.includes(p.category));
  if (skip !== 'institution' && f.institutions.length) r = r.filter(p => !!p.institution && f.institutions.includes(p.institution));
  if (f.type) r = r.filter(p => typeOf(p) === f.type);
  if (skip !== 'color' && f.colors.length) r = r.filter(p => p.colors?.some(c => f.colors.includes(c.name)));
  if (skip !== 'size' && f.sizes.length) r = r.filter(p => p.sizes?.some(s => f.sizes.includes(s)));
  if (skip !== 'availability' && f.availability.length) r = r.filter(p => f.availability.includes(inStock(p) ? 'in' : 'out'));
  if (f.price) r = r.filter(p => { const ep = effectivePrice(p); return ep >= f.price[0] && ep <= f.price[1]; });
  if (skip !== 'discount' && f.discounts.length) r = r.filter(p => f.discounts.some(t => discountPercent(p) >= Number(t)));
  return r;
}

function countBy(products, keysOf) {
  const counts = {};
  for (const p of products) for (const key of new Set(keysOf(p))) if (key) counts[key] = (counts[key] || 0) + 1;
  return counts;
}

// `products` must already be newest-first; that is the order ties keep.
export function buildShopPage(products, query) {
  const options = catalogOptions(products);
  const f = readShopQuery(query, options.accessoryCategories);

  const categoryBase = applyFilters(products, f, 'category');
  const discountBase = applyFilters(products, f, 'discount');
  const availabilityBase = applyFilters(products, f, 'availability');
  const facets = {
    gender: countBy(applyFilters(products, f, 'gender'), p => p.gender ?? []),
    institution: countBy(applyFilters(products, f, 'institution'), p => [p.institution]),
    category: countBy(categoryBase, p => [p.category]),
    accessories: categoryBase.filter(p => options.accessoryCategories.includes(p.category)).length,
    size: countBy(applyFilters(products, f, 'size'), p => p.sizes ?? []),
    color: countBy(applyFilters(products, f, 'color'), p => (p.colors ?? []).map(c => c.name)),
    discount: Object.fromEntries(DISCOUNT_TIERS.map(t => [t, discountBase.filter(p => discountPercent(p) >= t).length])),
    availability: {
      in: availabilityBase.filter(inStock).length,
      out: availabilityBase.filter(p => !inStock(p)).length,
    },
  };

  let result = applyFilters(products, f, null);
  if (f.search) {
    result = result.filter(p =>
      p.name.toLowerCase().includes(f.search) ||
      p.description.toLowerCase().includes(f.search) ||
      p.category.toLowerCase().includes(f.search)
    );
  }
  result = [...result];
  if (f.sort === 'bestselling') {
    result.sort((a, b) => {
      const catDiff = (options.rank.get(a.category) ?? Infinity) - (options.rank.get(b.category) ?? Infinity);
      if (catDiff !== 0) return catDiff;
      return (a.institution || '').localeCompare(b.institution || '');
    });
  } else if (f.sort === 'price-asc') {
    result.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  } else {
    result.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  }

  // One tile per colour (only the chosen colours when a colour filter is on).
  const tiles = [];
  for (const p of result) {
    if (p.colors?.length) {
      const shown = f.colors.length ? p.colors.filter(c => f.colors.includes(c.name)) : p.colors;
      for (const c of shown) tiles.push({ product: p, color: c.name });
    } else {
      tiles.push({ product: p, color: null });
    }
  }

  const pages = Math.max(1, Math.ceil(tiles.length / f.limit));
  const page = Math.min(f.page, pages);
  const pageTiles = tiles.slice((page - 1) * f.limit, page * f.limit);
  const pageProducts = Array.from(new Map(pageTiles.map(t => [String(t.product._id), t.product])).values());

  const { rank, ...publicOptions } = options; // eslint-disable-line no-unused-vars
  return {
    entries: pageTiles.map(t => ({ productId: String(t.product._id), color: t.color })),
    products: pageProducts,
    total: tiles.length,
    page,
    pages,
    limit: f.limit,
    facets,
    options: publicOptions,
  };
}
