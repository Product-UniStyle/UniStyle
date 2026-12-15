import { useEffect, useMemo, useState } from 'react';
import { api, type ShopResponse } from '@/lib/api';
import { adaptProduct } from '@/lib/productAdapter';
import type { Product, ProductColor } from '@/data/products';

// Pages ask the server only for what they show: the shop asks for one page of
// tiles (useShop), the home, cart and product pages for a handful of products
// (useProductList). Answers are kept in memory for this visit, so going Back to a
// page shows it again at once instead of waiting for the server.
const MAX_CACHED = 60;
function remember<T>(cache: Map<string, T>, key: string, value: T) {
  cache.set(key, value);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
}

export type ProductListParams = {
  featured?: boolean;
  institution?: string;
  notInstitution?: string;
  category?: string;
  limit: number;
};

const EMPTY: Product[] = [];
const listCache = new Map<string, Product[]>();
const listInFlight = new Map<string, Promise<Product[]>>();

function fetchList(key: string): Promise<Product[]> {
  const pending = listInFlight.get(key);
  if (pending) return pending;
  const params = JSON.parse(key) as ProductListParams;
  const promise = api.getProducts({ ...params, page: 1 })
    .then(res => {
      const products = res.products.map(adaptProduct);
      remember(listCache, key, products);
      return products;
    })
    .finally(() => listInFlight.delete(key));
  listInFlight.set(key, promise);
  return promise;
}

// A short newest-first list, e.g. { limit: 6 } or { institution, limit: 9 }.
// Pass null to load nothing (for example while the product itself is loading).
export function useProductList(params: ProductListParams | null) {
  const key = params
    ? JSON.stringify(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined).sort()))
    : null;
  const [loaded, setLoaded] = useState<{ key: string; products: Product[] } | null>(null);

  useEffect(() => {
    if (!key || listCache.has(key)) return;
    let active = true;
    fetchList(key)
      .then(products => { if (active) setLoaded({ key, products }); })
      .catch(() => { if (active) setLoaded({ key, products: EMPTY }); });
    return () => { active = false; };
  }, [key]);

  if (!key) return { products: EMPTY, loading: false };
  const cached = listCache.get(key) ?? (loaded?.key === key ? loaded.products : undefined);
  return { products: cached ?? EMPTY, loading: cached === undefined };
}

export type ShopTile = { key: string; product: Product; color?: ProductColor };
const shopCache = new Map<string, ShopResponse>();

// One page of the shop grid plus the sidebar counts, for a query string built
// by ShopPage. While a new page or filter loads, the last result stays on screen.
export function useShop(query: string) {
  const [state, setState] = useState<{ query: string; data: ShopResponse | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (shopCache.has(query)) return;
    let active = true;
    api.getShop(query)
      .then(data => {
        remember(shopCache, query, data);
        if (active) setState({ query, data, failed: false });
      })
      .catch(() => { if (active) setState(prev => ({ query, data: prev?.data ?? null, failed: true })); });
    return () => { active = false; };
  }, [query]);

  const data = shopCache.get(query) ?? state?.data ?? null;
  const settled = shopCache.has(query) || state?.query === query;
  const failed = !shopCache.has(query) && state?.query === query && state.failed;

  const tiles = useMemo<ShopTile[]>(() => {
    if (!data) return [];
    const byId = new Map(data.products.map(p => [p._id, adaptProduct(p)]));
    return data.entries.flatMap(({ productId, color }) => {
      const product = byId.get(productId);
      if (!product) return [];
      return [{
        key: color ? `${productId}-${color}` : productId,
        product,
        color: color ? product.colors?.find(c => c.name === color) : undefined,
      }];
    });
  }, [data]);

  return { data, tiles, loading: !settled, failed };
}

export function useProduct(slug: string | undefined) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setProduct(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api.getProductBySlug(slug)
      .then(({ product: backendProduct }) => {
        if (active) setProduct(adaptProduct(backendProduct));
      })
      .catch(() => { if (active) setProduct(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  return { product, loading };
}
