import { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { X, Filter, Grid3X3, LayoutGrid, LayoutList, ChevronDown, ChevronRight, Search, GraduationCap } from 'lucide-react';
import type { Product, ProductColor } from '@/data/products';
import { getInstitutionLogo } from '@/data/institutions';
import { useShop } from '@/hooks/useProducts';
import type { ShopResponse } from '@/lib/api';
import { useWishlist } from '@/context/WishlistContext';
import gsap from 'gsap';

const sortOptions = [
  { label: 'Best Selling', value: 'bestselling' },
  { label: 'Price: Low to High', value: 'price-asc' },
  { label: 'Price: High to Low', value: 'price-desc' },
];

const DISCOUNT_TIERS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

const CLOTHING_ORDER = ['Hoodie', 'Sweatshirt', 'T-Shirt', 'Bottoms', 'Caps'];
const CATEGORY_LABELS: Record<string, string> = { 'T-Shirt': 'T-Shirts', Hoodie: 'Hoodies', Sweatshirt: 'Sweatshirts' };

// What the sidebar shows before the first answer arrives from the server.
const EMPTY_FACETS: ShopResponse['facets'] = {
  gender: {}, institution: {}, category: {}, accessories: 0, size: {}, color: {}, discount: {}, availability: { in: 0, out: 0 },
};
const EMPTY_OPTIONS: ShopResponse['options'] = {
  categories: [], accessoryCategories: [], universities: [], schools: [], sizes: [], colors: [], minPrice: 0, maxPrice: 200,
};

// Returns `value` once it has stopped changing for `ms` milliseconds.
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

// Builds a Google-style page list: first page, last page, a window around the
// current page, and '...' where those ranges don't connect.
function getPageList(current: number, total: number): (number | '...')[] {
  const delta = 2;
  const windowStart = Math.max(2, current - delta);
  const windowEnd = Math.min(total - 1, current + delta);

  const list: (number | '...')[] = [1];
  if (windowStart > 2) list.push('...');
  for (let i = windowStart; i <= windowEnd; i++) list.push(i);
  if (windowEnd < total - 1) list.push('...');
  if (total > 1) list.push(total);
  return list;
}

type CoverLoading = { loading: 'eager' | 'lazy'; fetchPriority?: 'high' };
type PreviewStatus = 'loading' | 'ready' | 'failed';

function ProductCardPhotos({ name, images, linkTo, loading, fetchPriority }: CoverLoading & {
  name: string;
  images: string[];
  linkTo: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [preview, setPreview] = useState({
    current: 0,
    next: 0,
    status: {} as Record<number, PreviewStatus | undefined>,
  });

  useEffect(() => {
    if (!hovered || images.length < 2 || preview.status[preview.next] === 'loading') return;

    const timer = setTimeout(() => {
      setPreview(prev => {
        const next = (prev.next + 1) % images.length;
        const status = prev.status[next];
        if (next === 0 || status === 'ready') return { ...prev, next, current: next };
        if (status) return { ...prev, next };
        return { ...prev, next, status: { ...prev.status, [next]: 'loading' } };
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [hovered, images.length, preview]);

  function finishPreview(index: number, status: 'ready' | 'failed') {
    setPreview(prev => ({
      ...prev,
      current: status === 'ready' && prev.next === index ? index : prev.current,
      status: { ...prev.status, [index]: status },
    }));
  }

  return (
    <Link
      to={linkTo}
      className="block relative aspect-square overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setPreview(prev => ({ ...prev, current: 0, next: 0 }));
      }}
    >
      {images.map((src, i) => {
        const cover = i === 0;
        const status = preview.status[i];
        if (!cover && (!status || status === 'failed')) return null;

        return (
          <img
            key={i}
            src={src}
            alt={cover ? name : ''}
            loading={cover ? loading : 'eager'}
            fetchPriority={cover ? fetchPriority : undefined}
            onLoad={status === 'loading' ? () => finishPreview(i, 'ready') : undefined}
            onError={status === 'loading' ? () => finishPreview(i, 'failed') : undefined}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${i === preview.current ? 'opacity-100' : 'opacity-0'}`}
          />
        );
      })}
      {images.length > 1 && (
        <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {images.map((_, i) => (
            <span key={i} className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === preview.current ? 'bg-white scale-125' : 'bg-white/50'}`} />
          ))}
        </div>
      )}
    </Link>
  );
}

function ProductCard({ product, color, loading, fetchPriority }: CoverLoading & { product: Product; color?: ProductColor }) {
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const inWishlist = isInWishlist(product.id, color?.name ?? null);
  const hasCountdown = !!product.countdownEnd;
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const images = (color?.images && color.images.length > 0) ? color.images : product.images;
  const linkTo = `/product/${product.slug}${color ? `?color=${encodeURIComponent(color.name)}` : ''}`;

  useEffect(() => {
    if (!hasCountdown) return;
    const end = new Date(product.countdownEnd!).getTime();
    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) return;
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / (1000 * 60)) % 60),
        secs: Math.floor((diff / 1000) % 60),
      });
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [hasCountdown, product.countdownEnd]);

  return (
    <div className="group">
      <div className="relative bg-[#F5F5F5] overflow-hidden">
        <ProductCardPhotos
          key={JSON.stringify(images)}
          name={product.name}
          images={images}
          linkTo={linkTo}
          loading={loading}
          fetchPriority={fetchPriority}
        />
        {product.badge && (
          <span className="absolute top-3 left-3 bg-[#1A1A1A] text-white text-[11px] font-medium px-2 py-1">{product.badge}</span>
        )}
        {!!product.rating && (
          <span className="absolute top-3 right-3 flex items-center gap-0.5 bg-[#1B2A6B] text-white text-[11px] font-medium px-1.5 py-1">
            {product.rating.toFixed(1)}
            <svg width="10" height="10" viewBox="0 0 24 24" fill="#fff"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          </span>
        )}
        {hasCountdown && (
          <div className="absolute bottom-0 left-0 right-0 bg-[#1A1A1A] text-white flex items-center justify-center gap-2 py-2 text-[11px] font-medium">
            <span className="text-white/60">Ends in:</span>
            <span className="border border-white/30 px-1.5 py-0.5">{String(countdown.days).padStart(2, '0')}d</span>
            <span>:</span>
            <span className="border border-white/30 px-1.5 py-0.5">{String(countdown.hours).padStart(2, '0')}h</span>
            <span>:</span>
            <span className="border border-white/30 px-1.5 py-0.5">{String(countdown.mins).padStart(2, '0')}m</span>
            <span>:</span>
            <span className="border border-white/30 px-1.5 py-0.5">{String(countdown.secs).padStart(2, '0')}s</span>
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 duration-300">
          <button
            onClick={() => {
              if (inWishlist) removeFromWishlist(product.id, color?.name ?? null);
              else addToWishlist(product, color?.name ?? null);
            }}
            className={`w-full flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-wider py-2.5 border border-[#1A1A1A] transition-colors ${inWishlist ? 'bg-[#1A1A1A] text-white hover:bg-[#333]' : 'bg-white text-[#1A1A1A] hover:bg-[#F5F5F5]'}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill={inWishlist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            {inWishlist ? 'Wishlisted' : 'Wishlist'}
          </button>
        </div>
      </div>
      <div className="mt-3">
        <Link to={linkTo} title={product.name} className="block truncate text-base font-semibold text-[#1A1A1A] hover:underline">{product.name}</Link>
        {product.institution && (
          <p className="truncate text-sm text-[#666] mt-0.5">{product.institution}</p>
        )}
        <div className="flex items-center gap-2 mt-1">
          {product.salePrice ? (
            <>
              <span className="text-sm font-semibold text-[#DC2626]">AED {product.salePrice.toFixed(2)}</span>
              <span className="text-sm text-[#999] line-through">AED {product.price.toFixed(2)}</span>
            </>
          ) : (
            <span className="text-sm font-semibold">AED {product.price.toFixed(2)}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-square bg-[#EDEDED]" />
      <div className="mt-3 space-y-2">
        <div className="h-3.5 w-3/4 bg-[#EDEDED]" />
        <div className="h-3.5 w-1/3 bg-[#EDEDED]" />
      </div>
    </div>
  );
}

function InstitutionBanner({ name }: { name: string }) {
  const logo = getInstitutionLogo(name);
  return (
    <div className="relative mb-10 flex items-center justify-between gap-4 bg-[#1B2A6B] text-white px-6 md:px-10 py-6 overflow-hidden">
      <div className="flex items-center gap-4 min-w-0">
        {logo ? (
          <img src={logo} alt={name} className="w-14 h-14 shrink-0 rounded-full bg-white object-contain p-1.5" />
        ) : (
          <div className="w-14 h-14 shrink-0 rounded-full bg-white/10 flex items-center justify-center">
            <GraduationCap size={28} />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-playfair text-2xl md:text-3xl tracking-wide truncate">{name}</p>
          <p className="text-xs md:text-sm text-white/70 uppercase tracking-widest mt-1">Official Merchandise Collection</p>
        </div>
      </div>
      <p className="hidden md:block shrink-0 text-xs font-medium uppercase tracking-widest text-white/90">
        Shop All Products
      </p>
    </div>
  );
}

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  // Keyed on this history entry so a fresh visit (new nav) never accidentally
  // reuses another visit's saved position, but the browser Back button — which
  // returns to this exact entry — reliably finds it again.
  const scrollStateKey = `shop-scroll:${location.key}`;
  const sectionRef = useRef<HTMLDivElement>(null);

  const [priceRange, setPriceRange] = useState<[number, number] | null>(null); // null = whole price range
  const [sort, setSort] = useState('bestselling');
  const [gridCols, setGridCols] = useState(4);
  const [sortOpen, setSortOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accessoriesOpen, setAccessoriesOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMoreOpen, setShowMoreOpen] = useState(false);

  // Myntra-style "+N more" — each filter list shows only the first FILTER_LIMIT
  // options until its section is expanded, so a facet with hundreds of values
  // (e.g. institutions) doesn't blow out the sidebar.
  const FILTER_LIMIT = 5;
  const [expandedFilters, setExpandedFilters] = useState<Set<string>>(new Set());
  const toggleExpanded = (key: string) => {
    setExpandedFilters(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const PAGE_SIZE = 24;
  const [page, setPage] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(scrollStateKey);
      const parsedPage = saved ? Number(JSON.parse(saved).page) : NaN;
      return Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    } catch {
      return 1;
    }
  });
  const pageRef = useRef(page);
  useEffect(() => { pageRef.current = page; }, [page]);
  const isFirstFilterEffectRunRef = useRef(true);
  const scrollRestoredRef = useRef(false);

  // Tracks the live scroll position continuously (not just at unmount time) — some
  // cleanup that runs during route transition (e.g. the GSAP scroll-trigger teardown
  // below) resets window.scrollY to 0 before our own unmount cleanup gets a chance to
  // read it, so reading window.scrollY fresh at unmount is unreliable. This ref always
  // holds the last real position while the user was actually still on this page.
  const lastScrollYRef = useRef(0);
  useEffect(() => {
    const onScroll = () => { lastScrollYRef.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Freeze the scroll position on the click itself (capture phase — runs before
    // React Router's own Link click handling), not just on 'scroll' events: something
    // during route-transition teardown resets window.scrollY to 0 and dispatches a
    // real 'scroll' event for it too, which would otherwise stomp the ref right along
    // with window.scrollY. Capturing at click time is strictly earlier than that reset.
    const onClickCapture = () => { lastScrollYRef.current = window.scrollY; };
    document.addEventListener('click', onClickCapture, true);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, []);

  // The server does the filtering, counting, sorting and paging, and sends back
  // only the 24 tiles on this page plus the sidebar counts. Typing a search or
  // dragging the price slider waits a moment so each key press isn't a request.
  const debouncedSearch = useDebounced(searchQuery.trim(), 300);
  const debouncedPrice = useDebounced(priceRange, 300);
  const shopQuery = useMemo(() => {
    const q = new URLSearchParams();
    for (const key of ['gender', 'category', 'institution', 'type', 'color', 'size', 'availability', 'discount']) {
      const value = searchParams.get(key);
      if (value) q.set(key, value);
    }
    if (debouncedPrice) {
      q.set('minPrice', String(debouncedPrice[0]));
      q.set('maxPrice', String(debouncedPrice[1]));
    }
    if (debouncedSearch) q.set('search', debouncedSearch);
    if (sort !== 'bestselling') q.set('sort', sort);
    q.set('page', String(page));
    q.set('limit', String(PAGE_SIZE));
    q.sort();
    return q.toString();
  }, [searchParams, debouncedPrice, debouncedSearch, sort, page]);
  const { data, tiles: pagedEntries, loading, failed } = useShop(shopQuery);
  const gridRef = useRef<HTMLDivElement>(null);
  const [firstRowSize, setFirstRowSize] = useState(1);
  const hasTiles = pagedEntries.length > 0;

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!hasTiles || !grid) return;

    const observer = new ResizeObserver(() => {
      setFirstRowSize(getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length);
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [gridCols, hasTiles]);

  const facets = data?.facets ?? EMPTY_FACETS;
  const options = data?.options ?? EMPTY_OPTIONS;
  const total = data?.total ?? 0;
  const totalPages = data?.pages ?? 1;
  const currentPage = data?.page ?? page; // the server moves a page past the end back to the last one
  const accessoryCategories = options.accessoryCategories;

  // The URL is the single source of truth for every filter — not a separate
  // useState mirror — so the browser back/forward buttons, the navbar's active-link
  // highlighting, and sidebar checkbox toggles all always agree on the current
  // filter state instead of drifting apart.
  const getParamList = (key: string) => {
    const raw = searchParams.get(key);
    return raw ? raw.split(',').filter(Boolean) : [];
  };

  const setParamList = (key: string, values: string[]) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (values.length > 0) next.set(key, values.join(','));
      else next.delete(key);
      return next;
    }, { replace: true });
  };

  const selectedCategories = useMemo(() => {
    const raw = getParamList('category');
    if (raw.includes('Accessories')) {
      return Array.from(new Set([...raw.filter(c => c !== 'Accessories'), ...accessoryCategories]));
    }
    return raw;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, accessoryCategories]);
  const selectedGenders = useMemo(() => getParamList('gender'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedInstitutions = useMemo(() => getParamList('institution'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedType = searchParams.get('type') as 'university' | 'school' | null;
  const selectedColors = useMemo(() => getParamList('color'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedSizes = useMemo(() => getParamList('size'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedAvailability = useMemo(() => getParamList('availability'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedDiscounts = useMemo(() => getParamList('discount'), [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-expand the accessories subpanel when one of its subcategories is active
  // in the URL (e.g. arriving via a header link), without fighting a manual toggle.
  useEffect(() => {
    if (selectedCategories.some(c => accessoryCategories.includes(c))) setAccessoriesOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, accessoryCategories]);

  const { universities, schools, categories, sizes: allSizes, colors: colorOptions, minPrice, maxPrice } = options;
  const shownPrice = priceRange ?? [minPrice, maxPrice];

  const accessorySubcategories = useMemo(
    () => categories.filter(c => accessoryCategories.includes(c)),
    [categories, accessoryCategories]
  );

  const otherCategories = useMemo(
    () => categories.filter(c => !accessoryCategories.includes(c)),
    [categories, accessoryCategories]
  );

  const sortedClothingCategories = useMemo(() => {
    const ordered = CLOTHING_ORDER.filter(c => otherCategories.includes(c));
    const rest = otherCategories.filter(c => !CLOTHING_ORDER.includes(c));
    return [...ordered, ...rest];
  }, [otherCategories]);

  // Categories with zero matching products under the current filter context are
  // dropped from the sidebar entirely instead of showing a dead "Blazer (0)" row.
  const visibleClothingCategories = sortedClothingCategories.filter(cat => (facets.category[cat] ?? 0) > 0);
  const visibleAccessorySubcategories = accessorySubcategories.filter(cat => (facets.category[cat] ?? 0) > 0);

  // Jump back to page 1 whenever filters/sort change the result set, and clamp
  // down if the current page no longer exists (e.g. a filter shrinks the list).
  // Skipped on the very first run so a restored page (from Back navigation) isn't
  // immediately stomped back to 1 before the user even touches a filter.
  // Keyed off serialized filter *values*, not the raw arrays: selectedCategories
  // (via accessoryCategories) gets a brand-new array reference once useProducts'
  // async fetch resolves, even when its contents haven't actually changed — a plain
  // reference-based dep list would treat that as a real filter change and reset
  // the page, silently overriding a page restored from Back navigation.
  const filterSignature = JSON.stringify([selectedGenders, selectedCategories, selectedInstitutions, selectedType, selectedColors, selectedSizes, selectedAvailability, selectedDiscounts, priceRange, searchQuery, sort]);
  useEffect(() => {
    if (isFirstFilterEffectRunRef.current) {
      isFirstFilterEffectRunRef.current = false;
      return;
    }
    setPage(1);
  }, [filterSignature]);

  // Restore scroll position after returning via Back — must wait for products to
  // finish loading so the page is tall enough to actually scroll to that position.
  useEffect(() => {
    if (loading || scrollRestoredRef.current) return;
    scrollRestoredRef.current = true;
    try {
      const saved = sessionStorage.getItem(scrollStateKey);
      if (saved) {
        const { scrollY } = JSON.parse(saved);
        if (typeof scrollY === 'number') window.scrollTo(0, scrollY);
      }
    } catch {
      // ignore malformed/unavailable sessionStorage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Save scroll position + page just before leaving this page (e.g. clicking into
  // a product), so the Back button can restore exactly where the user was.
  useEffect(() => {
    return () => {
      try {
        sessionStorage.setItem(scrollStateKey, JSON.stringify({ page: pageRef.current, scrollY: lastScrollYRef.current }));
      } catch {
        // ignore unavailable sessionStorage (e.g. private browsing quota)
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearFilters = () => {
    setPriceRange(null);
    setSearchQuery('');
    setSearchParams(selectedType ? { type: selectedType } : {}, { replace: true });
  };

  const toggleGender = (gender: string) => {
    setParamList('gender', selectedGenders.includes(gender) ? selectedGenders.filter(g => g !== gender) : [...selectedGenders, gender]);
  };

  const toggleCategory = (cat: string) => {
    setParamList('category', selectedCategories.includes(cat) ? selectedCategories.filter(c => c !== cat) : [...selectedCategories, cat]);
  };

  const toggleInstitution = (uni: string) => {
    const nextInstitutions = selectedInstitutions.includes(uni) ? selectedInstitutions.filter(u => u !== uni) : [...selectedInstitutions, uni];
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      // A specific institution already disambiguates university vs. school, so
      // drop 'type' to avoid it silently zeroing out results (e.g. type=school
      // still set from a header click, then checking a university in the sidebar).
      next.delete('type');
      if (nextInstitutions.length > 0) next.set('institution', nextInstitutions.join(',')); else next.delete('institution');
      return next;
    }, { replace: true });
  };

  const toggleSize = (size: string) => {
    setParamList('size', selectedSizes.includes(size) ? selectedSizes.filter(s => s !== size) : [...selectedSizes, size]);
  };

  const toggleColor = (name: string) => {
    setParamList('color', selectedColors.includes(name) ? selectedColors.filter(c => c !== name) : [...selectedColors, name]);
  };

  const toggleAvailability = (key: string) => {
    setParamList('availability', selectedAvailability.includes(key) ? selectedAvailability.filter(a => a !== key) : [...selectedAvailability, key]);
  };

  const toggleDiscount = (tier: string) => {
    setParamList('discount', selectedDiscounts.includes(tier) ? selectedDiscounts.filter(d => d !== tier) : [...selectedDiscounts, tier]);
  };

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.shop-card', { y: 30, opacity: 0, duration: 0.5, stagger: 0.08, scrollTrigger: { trigger: sectionRef.current, start: 'top 80%' } });
    }, sectionRef);
    return () => ctx.revert();
  }, [pagedEntries]);

  return (
    <div className="mt-[72px]">
      {/* Banner */}
      {/* <div className="relative bg-[#1A1A1A] h-[300px] md:h-[400px] flex flex-col items-center justify-center text-white">
        <div className="absolute inset-0 opacity-30">
          <img src="/hero-1.jpg" alt="" className="w-full h-full object-cover" />
        </div>
        <div className="relative z-10 text-center">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">PRODUCTS</h1>
          <p className="text-sm text-white/70 mt-3">Home / Products</p>
        </div>
      </div> */}

      <div ref={sectionRef} className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
        <div className="flex items-start gap-8">
          {/* Mobile backdrop */}
          {sidebarOpen && (
            <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
          )}
          {/* Sidebar */}
          <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-72 bg-white lg:w-[280px] lg:shrink-0 p-6 lg:p-0 overflow-y-auto transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} border-r lg:border-0 border-[#E5E5E5]`}>
            <div className="flex items-center justify-between mb-6 lg:hidden">
              <h3 className="font-semibold">Filters</h3>
              <button onClick={() => setSidebarOpen(false)}><X size={20} /></button>
            </div>
            <div className="flex items-center  mb-6">
              <button onClick={clearFilters} className="text-xs font-medium text-[#666] hover:text-[#1A1A1A] underline transition-colors">
                Clear Filter
              </button>
            </div>

            <>

                {/* Gender */}
                <div className="mb-6">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Gender</h4>
                  <div className="space-y-2">
                    {(['men', 'women'] as const).map(gender => {
                      const count = facets.gender[gender] ?? 0;
                      return (
                        <label key={gender} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                          <input type="checkbox" checked={selectedGenders.includes(gender)} onChange={() => toggleGender(gender)} className="accent-[#1A1A1A]" />
                          {selectedType === 'school'
                            ? gender === 'men' ? 'Boys' : 'Girls'
                            : gender === 'men' ? 'Him' : 'Her'} ({count})
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Universities */}
                {universities.length > 0 && selectedType !== 'school' && (
                  <div className="mb-6">
                    <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Universities</h4>
                    <div className="space-y-2">
                      {(expandedFilters.has('universities') ? universities : universities.slice(0, FILTER_LIMIT)).map(uni => {
                        const count = facets.institution[uni] ?? 0;
                        return (
                          <label key={uni} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                            <input type="checkbox" checked={selectedInstitutions.includes(uni)} onChange={() => toggleInstitution(uni)} className="accent-[#1A1A1A]" />
                            {uni} ({count})
                          </label>
                        );
                      })}
                    </div>
                    {universities.length > FILTER_LIMIT && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded('universities')}
                        className="text-xs font-medium text-[#DC2626] hover:underline transition-colors mt-2"
                      >
                        {expandedFilters.has('universities') ? 'Show less' : `+ ${universities.length - FILTER_LIMIT} more`}
                      </button>
                    )}
                  </div>
                )}

                {/* Schools */}
                {schools.length > 0 && selectedType !== 'university' && (
                  <div className="mb-6">
                    <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Schools</h4>
                    <div className="space-y-2">
                      {(expandedFilters.has('schools') ? schools : schools.slice(0, FILTER_LIMIT)).map(school => {
                        const count = facets.institution[school] ?? 0;
                        return (
                          <label key={school} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                            <input type="checkbox" checked={selectedInstitutions.includes(school)} onChange={() => toggleInstitution(school)} className="accent-[#1A1A1A]" />
                            {school} ({count})
                          </label>
                        );
                      })}
                    </div>
                    {schools.length > FILTER_LIMIT && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded('schools')}
                        className="text-xs font-medium text-[#DC2626] hover:underline transition-colors mt-2"
                      >
                        {expandedFilters.has('schools') ? 'Show less' : `+ ${schools.length - FILTER_LIMIT} more`}
                      </button>
                    )}
                  </div>
                )}

                {/* Categories */}
                <div className="mb-6">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Categories</h4>
                  <div className="space-y-2">
                    {(expandedFilters.has('categories') ? visibleClothingCategories : visibleClothingCategories.slice(0, FILTER_LIMIT)).map(cat => {
                      const count = facets.category[cat] ?? 0;
                      const label = CATEGORY_LABELS[cat] || cat;
                      return (
                        <label key={cat} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                          <input type="checkbox" checked={selectedCategories.includes(cat)} onChange={() => toggleCategory(cat)} className="accent-[#1A1A1A]" />
                          {label} ({count})
                        </label>
                      );
                    })}
                    {visibleClothingCategories.length > FILTER_LIMIT && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded('categories')}
                        className="text-xs font-medium text-[#DC2626] hover:underline transition-colors"
                      >
                        {expandedFilters.has('categories') ? 'Show less' : `+ ${visibleClothingCategories.length - FILTER_LIMIT} more`}
                      </button>
                    )}
                    {visibleAccessorySubcategories.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between w-full text-sm text-[#666]">
                          <label className="flex items-center gap-2 cursor-pointer hover:text-[#1A1A1A]">
                            <input
                              type="checkbox"
                              ref={el => {
                                if (el) {
                                  const selectedCount = visibleAccessorySubcategories.filter(c => selectedCategories.includes(c)).length;
                                  el.indeterminate = selectedCount > 0 && selectedCount < visibleAccessorySubcategories.length;
                                }
                              }}
                              checked={visibleAccessorySubcategories.every(c => selectedCategories.includes(c))}
                              onChange={() => {
                                const allSelected = visibleAccessorySubcategories.every(c => selectedCategories.includes(c));
                                setParamList('category', allSelected
                                  ? selectedCategories.filter(c => !visibleAccessorySubcategories.includes(c))
                                  : Array.from(new Set([...selectedCategories, ...visibleAccessorySubcategories])));
                              }}
                              className="accent-[#1A1A1A]"
                            />
                            Accessories ({facets.accessories})
                          </label>
                          <button
                            type="button"
                            onClick={() => setAccessoriesOpen(prev => !prev)}
                            aria-label="Toggle accessories subcategories"
                          >
                            <ChevronRight size={14} className={`transition-transform ${accessoriesOpen ? 'rotate-90' : ''}`} />
                          </button>
                        </div>
                        {accessoriesOpen && (
                          <div className="mt-2 ml-4 space-y-2">
                            {visibleAccessorySubcategories.map(cat => {
                              const count = facets.category[cat] ?? 0;
                              return (
                                <label key={cat} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                                  <input type="checkbox" checked={selectedCategories.includes(cat)} onChange={() => toggleCategory(cat)} className="accent-[#1A1A1A]" />
                                  {cat} ({count})
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Size */}
                {allSizes.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Size</h4>
                    <div className="space-y-2">
                      {allSizes.map(size => {
                        const count = facets.size[size] ?? 0;
                        return (
                          <label key={size} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                            <input type="checkbox" checked={selectedSizes.includes(size)} onChange={() => toggleSize(size)} className="accent-[#1A1A1A]" />
                            {size} ({count})
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Price */}
                <div className="mb-6">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Price</h4>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs text-[#666]">AED {shownPrice[0]}</span>
                    <span className="text-xs text-[#666]">-</span>
                    <span className="text-xs text-[#666]">AED {shownPrice[1]}</span>
                  </div>
                  <div className="relative h-4">
                    <div className="absolute top-1/2 left-0 right-0 h-1 -translate-y-1/2 rounded-full bg-[#E5E5E5]" />
                    <div
                      className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#1A1A1A]"
                      style={{
                        left: `${((shownPrice[0] - minPrice) / (maxPrice - minPrice || 1)) * 100}%`,
                        right: `${100 - ((Math.min(shownPrice[1], maxPrice) - minPrice) / (maxPrice - minPrice || 1)) * 100}%`,
                      }}
                    />
                    <input
                      type="range"
                      min={minPrice}
                      max={maxPrice}
                      value={shownPrice[0]}
                      onChange={e => setPriceRange([Math.min(parseInt(e.target.value), shownPrice[1] - 1), shownPrice[1]])}
                      className="dual-range-input"
                      aria-label="Minimum price"
                    />
                    <input
                      type="range"
                      min={minPrice}
                      max={maxPrice}
                      value={Math.min(shownPrice[1], maxPrice)}
                      onChange={e => setPriceRange([shownPrice[0], Math.max(parseInt(e.target.value), shownPrice[0] + 1)])}
                      className="dual-range-input"
                      aria-label="Maximum price"
                    />
                  </div>
                </div>

                {/* Colors */}
                {colorOptions.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Color</h4>
                  <div className="flex flex-wrap gap-2">
                    {(expandedFilters.has('colors') ? colorOptions : colorOptions.slice(0, FILTER_LIMIT)).map(c => {
                      const count = facets.color[c.name] ?? 0;
                      return (
                        <button
                          key={c.name}
                          onClick={() => toggleColor(c.name)}
                          className={`w-6 h-6 rounded-full border-2 transition-all ${selectedColors.includes(c.name) ? 'border-[#1A1A1A] scale-110' : 'border-[#E5E5E5]'}`}
                          style={{ backgroundColor: c.hex }}
                          title={`${c.name} (${count})`}
                        />
                      );
                    })}
                  </div>
                  {colorOptions.length > FILTER_LIMIT && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded('colors')}
                      className="text-xs font-medium text-[#DC2626] hover:underline transition-colors mt-2"
                    >
                      {expandedFilters.has('colors') ? 'Show less' : `+ ${colorOptions.length - FILTER_LIMIT} more`}
                    </button>
                  )}
                </div>
                )}

                {/* Discount range */}
                <div className="mb-6">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Discount Range</h4>
                  <div className="space-y-2">
                    {(expandedFilters.has('discount') ? DISCOUNT_TIERS : DISCOUNT_TIERS.slice(0, FILTER_LIMIT)).map(tier => {
                      const count = facets.discount[tier] ?? 0;
                      return (
                        <label key={tier} className="flex items-center gap-2 text-sm text-[#666] cursor-pointer hover:text-[#1A1A1A]">
                          <input type="checkbox" checked={selectedDiscounts.includes(String(tier))} onChange={() => toggleDiscount(String(tier))} className="accent-[#1A1A1A]" />
                          {tier}% & above ({count})
                        </label>
                      );
                    })}
                  </div>
                  {DISCOUNT_TIERS.length > FILTER_LIMIT && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded('discount')}
                      className="text-xs font-medium text-[#DC2626] hover:underline transition-colors mt-2"
                    >
                      {expandedFilters.has('discount') ? 'Show less' : `+ ${DISCOUNT_TIERS.length - FILTER_LIMIT} more`}
                    </button>
                  )}
                </div>

                {/* Show more */}
                {/* <button
                  type="button"
                  onClick={() => setShowMoreOpen(true)}
                  className="text-xs font-medium text-[#666] hover:text-[#1A1A1A] underline transition-colors mb-6"
                >
                  Show more filters
                </button> */}
            </>
          </aside>

          {/* Show more popup */}
          {showMoreOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowMoreOpen(false)}>
              <div className="bg-white w-[90%] max-w-sm p-6" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-semibold">More Filters</h3>
                  <button onClick={() => setShowMoreOpen(false)} aria-label="Close"><X size={20} /></button>
                </div>

                {/* Availability */}
                <div className="mb-2">
                  <h4 className="text-sm font-semibold uppercase tracking-wider mb-3">Availability</h4>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm text-[#666] cursor-pointer">
                      <input type="checkbox" checked={selectedAvailability.includes('in')} onChange={() => toggleAvailability('in')} className="accent-[#1A1A1A]" />
                      In stock ({facets.availability.in})
                    </label>
                    <label className="flex items-center gap-2 text-sm text-[#666] cursor-pointer">
                      <input type="checkbox" checked={selectedAvailability.includes('out')} onChange={() => toggleAvailability('out')} className="accent-[#1A1A1A]" />
                      Out of stock ({facets.availability.out})
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            {selectedInstitutions.length === 1 && <InstitutionBanner name={selectedInstitutions[0]} />}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2 bg-white border border-[#E5E5E5] rounded-md px-3 py-2 w-[260px] shrink-0">
                  <Search size={16} className="text-[#999] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="flex-1 min-w-0 bg-transparent outline-none text-sm text-[#1A1A1A] placeholder:text-[#999]"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} aria-label="Clear search" className="text-[#999] hover:text-[#1A1A1A] shrink-0">
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-sm text-[#666] whitespace-nowrap">
                  Showing {pagedEntries.length} of {total} products
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="hidden md:flex items-center gap-1">
                  <button onClick={() => setGridCols(2)} className={`p-2 ${gridCols === 2 ? 'text-[#1A1A1A]' : 'text-[#999]'}`}><LayoutGrid size={18} /></button>
                  <button onClick={() => setGridCols(3)} className={`p-2 ${gridCols === 3 ? 'text-[#1A1A1A]' : 'text-[#999]'}`}><Grid3X3 size={18} /></button>
                  <button onClick={() => setGridCols(4)} className={`p-2 ${gridCols === 4 ? 'text-[#1A1A1A]' : 'text-[#999]'}`}><LayoutList size={18} /></button>
                </div>
                <div className="relative">
                  <button onClick={() => setSortOpen(!sortOpen)} className="flex items-center gap-2 text-sm border border-[#E5E5E5] px-3 py-2 hover:border-[#1A1A1A] transition-colors">
                    Sort By
                    <ChevronDown size={14} />
                  </button>
                  {sortOpen && (
                    <div className="absolute right-0 top-full mt-1 bg-white border border-[#E5E5E5] py-1 min-w-[200px] z-10">
                      {sortOptions.map(o => (
                        <button
                          key={o.value}
                          onClick={() => { setSort(o.value); setSortOpen(false); }}
                          className={`block w-full text-left px-4 py-2 text-sm hover:bg-[#F5F5F5] ${sort === o.value ? 'font-medium' : 'text-[#666]'}`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 border border-[#E5E5E5]"><Filter size={18} /></button>
              </div>
            </div>

            {/* Product Grid */}
            {!data && !failed ? (
              <div className={`grid gap-6 ${gridCols === 2 ? 'grid-cols-2' : gridCols === 3 ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'}`}>
                {Array.from({ length: gridCols === 2 ? 8 : gridCols === 3 ? 9 : 12 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : total > 0 ? (
              <>
                <div ref={gridRef} className={`grid gap-6 transition-opacity ${loading ? 'opacity-60' : ''} ${gridCols === 2 ? 'grid-cols-2' : gridCols === 3 ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'}`}>
                  {pagedEntries.map(({ key, product, color }, index) => (
                    <div key={key} className="shop-card">
                      <ProductCard
                        product={product}
                        color={color}
                        loading={index < firstRowSize ? 'eager' : 'lazy'}
                        fetchPriority={index === 0 ? 'high' : undefined}
                      />
                    </div>
                  ))}
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-10 pt-6 border-t border-[#E5E5E5]">
                    <button
                      onClick={() => { setPage(currentPage - 1); window.scrollTo(0, 0); }}
                      disabled={currentPage <= 1}
                      className="text-sm border border-[#E5E5E5] px-4 py-2 hover:border-[#1A1A1A] transition-colors disabled:opacity-40 disabled:hover:border-[#E5E5E5] disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    {getPageList(currentPage, totalPages).map((p, i) =>
                      p === '...' ? (
                        <span key={`ellipsis-${i}`} className="w-9 h-9 flex items-center justify-center text-sm text-[#999]">
                          ...
                        </span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => { setPage(p); window.scrollTo(0, 0); }}
                          aria-current={p === currentPage ? 'page' : undefined}
                          className={`w-9 h-9 flex items-center justify-center text-sm border transition-colors ${
                            p === currentPage
                              ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                              : 'border-[#E5E5E5] hover:border-[#1A1A1A]'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )}
                    <button
                      onClick={() => { setPage(currentPage + 1); window.scrollTo(0, 0); }}
                      disabled={currentPage >= totalPages}
                      className="text-sm border border-[#E5E5E5] px-4 py-2 hover:border-[#1A1A1A] transition-colors disabled:opacity-40 disabled:hover:border-[#E5E5E5] disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-20">
                {failed ? (
                  <>
                    <p className="text-lg text-[#666] mb-4">Products couldn't be loaded. Please check your connection.</p>
                    <button onClick={() => window.location.reload()} className="text-sm underline font-medium">Try again</button>
                  </>
                ) : (
                  <>
                    <p className="text-lg text-[#666] mb-4">No products match your filters.</p>
                    <button onClick={clearFilters} className="text-sm underline font-medium">Clear all filters</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
