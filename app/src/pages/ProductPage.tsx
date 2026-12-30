import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, HelpCircle, Truck, Share2, Check, Star, ChevronLeft, ChevronRight, ShoppingBag, ArrowRight, Lock, RefreshCw, Link2, MessageCircle, Facebook, Instagram, X } from 'lucide-react';
import { useProduct, useProductList } from '@/hooks/useProducts';
import type { Product } from '@/data/products';
import { api, type BackendReview } from '@/lib/api';
import { usePageSeo } from '@/lib/seo';
import { getSizeChart } from '@/data/sizeCharts';

function SizeGuideDrawer({ product, image, selectedSize, onSelect, onClose, inWishlist, onToggleWishlist, onAddToBag }: {
  product: Product; image: string; selectedSize: string; onSelect: (size: string) => void; onClose: () => void;
  inWishlist: boolean; onToggleWishlist: () => void; onAddToBag: () => void;
}) {
  const [tab, setTab] = useState<'chart' | 'measure'>('chart');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const chart = getSizeChart(product.category);
  // Only the sizes this product actually offers — falls back to the full chart
  // if none of its size labels match the generic chart rows (e.g. custom sizing).
  const rows = product.sizes?.length ? chart.rows.filter(r => product.sizes!.includes(r.size)) : chart.rows;
  const visibleRows = rows.length > 0 ? rows : chart.rows;
  const toUnit = (inches: number) => unit === 'cm' ? Math.round(inches * 2.54 * 10) / 10 : inches;

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/50" onClick={onClose}>
      <div className="w-full md:w-1/2 bg-white h-full overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          <button onClick={onClose} aria-label="Close" className="mb-4 text-[#666] hover:text-[#1A1A1A]"><X size={22} /></button>

          <div className="flex items-center gap-4 mb-6">
            <img src={image} alt={product.name} className="w-36 h-36 object-cover bg-[#F5F5F5] shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-base">{product.name}</p>
              {product.institution && <p className="text-sm text-[#666]">{product.institution}</p>}
              <div className="flex items-center gap-2 mt-2">
                {product.salePrice ? (
                  <>
                    <span className="text-sm font-semibold">AED {product.salePrice.toFixed(2)}</span>
                    <span className="text-xs text-[#999] line-through">AED {product.price.toFixed(2)}</span>
                  </>
                ) : (
                  <span className="text-sm font-semibold">AED {product.price.toFixed(2)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center border-b border-[#E5E5E5] mb-6">
            {(['chart', 'measure'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 text-center pb-3 text-base font-medium border-b-2 -mb-px transition-colors ${tab === t ? 'border-[#1A1A1A] text-[#1A1A1A]' : 'border-transparent text-[#999]'}`}
              >
                {t === 'chart' ? 'Size Chart' : 'How to measure'}
              </button>
            ))}
          </div>

          {tab === 'chart' ? (
            <>
              <div className="flex justify-end mb-3">
                <div className="flex border border-[#E5E5E5] rounded-full overflow-hidden text-xs font-medium">
                  {(['in', 'cm'] as const).map(u => (
                    <button
                      key={u}
                      onClick={() => setUnit(u)}
                      className={`px-3 py-1.5 ${unit === u ? 'bg-[#1A1A1A] text-white' : 'bg-white text-[#666]'}`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-center">
                  <thead>
                    <tr className="text-[#666]">
                      <th className="py-2 px-3 font-medium"></th>
                      <th className="py-2 px-3 font-medium">Size</th>
                      <th className="py-2 px-3 font-medium">Brand Size</th>
                      {chart.columns.map(c => (
                        <th key={c} className="py-2 px-3 font-medium whitespace-nowrap">{c} ({unit})</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map(row => (
                      <tr
                        key={row.size}
                        onClick={() => onSelect(row.size)}
                        className="border-t border-[#F0F0F0] cursor-pointer hover:bg-[#FAFAFA]"
                      >
                        <td className="py-3 px-3">
                          <input type="radio" readOnly checked={selectedSize === row.size} className="accent-[#1A1A1A]" />
                        </td>
                        <td className="py-3 px-3 font-medium">{row.size}</td>
                        <td className="py-3 px-3">{row.brandSize}</td>
                        {row.values.map((v, i) => (
                          <td key={i} className="py-3 px-3">{toUnit(v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {chart.howToMeasure.map(m => (
                <div key={m.label}>
                  <p className="text-sm font-semibold mb-1">{m.label}</p>
                  <p className="text-sm text-[#666] leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t border-[#E5E5E5] p-4 flex items-center gap-3">
          <button
            onClick={onAddToBag}
            disabled={!!product.sizes?.length && !selectedSize}
            className="flex-1 flex items-center justify-center gap-2 bg-[#1A1A1A] text-white text-sm font-semibold uppercase tracking-wider py-3.5 hover:bg-[#333] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingBag size={16} /> Add to Bag
          </button>
          <button
            onClick={onToggleWishlist}
            className="flex-1 flex items-center justify-center gap-2 bg-white text-[#1A1A1A] border border-[#1A1A1A] text-sm font-semibold uppercase tracking-wider py-3.5 hover:bg-[#F5F5F5] transition-colors"
          >
            <Heart size={16} fill={inWishlist ? 'currentColor' : 'none'} /> {inWishlist ? 'Wishlisted' : 'Wishlist'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Category names in the catalog (Hoodie, Sweatshirt, T-Shirt) are singular;
// a few (Bottoms, Caps) are already plural, so only pluralize when needed.
const pluralizeCategory = (category: string) => category.endsWith('s') ? category : `${category}s`;

const TRUST_BADGES = [
  { icon: Check, label: 'Official University Merchandise' },
  { icon: Lock, label: 'Secure Checkout' },
  { icon: Truck, label: 'Fast UAE Delivery' },
  { icon: RefreshCw, label: 'Easy Exchanges' },
];

function CollectionRow({ title, products }: { title: string; products: Product[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (products.length === 0) return null;

  const scrollNext = () => {
    scrollRef.current?.scrollBy({ left: 280, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-10">
      <h2 className="font-playfair text-2xl md:text-3xl font-bold tracking-normal uppercase mb-6">{title}</h2>
      <div className="relative">
        <div ref={scrollRef} className="flex gap-6 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {products.map(p => <CollectionCard key={p.id} product={p} />)}
        </div>
        {products.length > 4 && (
          <button
            onClick={scrollNext}
            className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white border border-[#1A1A1A] shadow items-center justify-center"
            aria-label="Show more"
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

function CollectionCard({ product }: { product: Product }) {
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const inWishlist = isInWishlist(product.id);
  const [imgIndex, setImgIndex] = useState(0);
  const cycleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  return (
    <div className="group shrink-0 w-[calc(50%-12px)] md:w-[calc(20%-19.5px)]">
      <div className="relative bg-white overflow-hidden">
        <Link
          to={`/product/${product.slug}`}
          className="block relative aspect-square overflow-hidden"
          onMouseEnter={() => {
            if (product.images.length < 2) return;
            cycleRef.current = setInterval(() => {
              setImgIndex(prev => (prev + 1) % product.images.length);
            }, 1200);
          }}
          onMouseLeave={() => {
            if (cycleRef.current) clearInterval(cycleRef.current);
            setImgIndex(0);
          }}
        >
          {product.images.map((src, i) => (
            <img
              key={i}
              src={src}
              alt={product.name}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${i === imgIndex ? 'opacity-100' : 'opacity-0'}`}
            />
          ))}
          {product.images.length > 1 && (
            <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              {product.images.map((_, i) => (
                <span key={i} className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === imgIndex ? 'bg-white scale-125' : 'bg-white/50'}`} />
              ))}
            </div>
          )}
        </Link>
        <button
          onClick={() => {
            if (inWishlist) removeFromWishlist(product.id);
            else addToWishlist(product);
          }}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white flex items-center justify-center shadow"
        >
          <Heart size={14} fill={inWishlist ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="mt-3">
        <Link to={`/product/${product.slug}`} className="text-sm font-medium text-[#1A1A1A] hover:underline">{product.name}</Link>
      </div>
    </div>
  );
}
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { showToast } from '@/components/ToastContainer';
import gsap from 'gsap';

function ZoomLightbox({ images, name, current, onChange, onClose }: {
  images: string[]; name: string; current: number;
  onChange: (i: number) => void; onClose: () => void;
}) {
  const prev = () => onChange((current - 1 + images.length) % images.length);
  const next = () => onChange((current + 1) % images.length);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [current]);

  return (
    <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center" onClick={onClose}>
      <button className="absolute top-6 right-6 text-white hover:opacity-70" onClick={onClose}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <button
        className="absolute left-4 text-white p-3 hover:bg-white/10 rounded-full"
        onClick={e => { e.stopPropagation(); prev(); }}
      >
        <ChevronLeft size={28} />
      </button>
      <img src={images[current]} alt={name} className="max-w-[80vw] max-h-[85vh] object-contain" onClick={e => e.stopPropagation()} />
      <button
        className="absolute right-4 text-white p-3 hover:bg-white/10 rounded-full"
        onClick={e => { e.stopPropagation(); next(); }}
      >
        <ChevronRight size={28} />
      </button>
      <span className="absolute bottom-6 text-white text-sm">{current + 1} / {images.length}</span>
    </div>
  );
}

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { product, loading } = useProduct(slug);
  const { items: cartItems, addToCart } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const sectionRef = useRef<HTMLDivElement>(null);

  usePageSeo(
    product ? [product.name, product.institution].filter(Boolean).join(' - ') : undefined,
    product?.description,
  );
  const [selectedColor, setSelectedColor] = useState(product?.colors?.[0]?.name || '');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [mainImage, setMainImage] = useState(0);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [zoomOpen, setZoomOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [reviews, setReviews] = useState<BackendReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);
  // Two short lists for the sections under the product, each asked for on its own
  // (one extra slot because the product itself may come back in the list).
  const { products: sameInstitution } = useProductList(
    product?.institution ? { institution: product.institution, limit: 9 } : null
  );
  const { products: sameCategory } = useProductList(
    product ? { category: product.category, notInstitution: product.institution ?? '', limit: 9 } : null
  );

  useEffect(() => {
    if (!shareOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [shareOpen]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    showToast('Link copied');
    setShareOpen(false);
  };

  const handleShareWhatsApp = () => {
    const text = product ? `${product.name} - ${window.location.href}` : window.location.href;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    setShareOpen(false);
  };

  const handleShareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`, '_blank');
    setShareOpen(false);
  };

  const completeCollection = product
    ? sameInstitution.filter(p => p.id !== product.id && p.institution && p.institution === product.institution).slice(0, 8)
    : [];

  const handleShareInstagram = () => {
    navigator.clipboard.writeText(window.location.href);
    showToast('Link copied — paste it on Instagram');
    window.open('https://www.instagram.com/', '_blank');
    setShareOpen(false);
  };

  // Breadcrumb labels derived from real product data.
  const topLevelLabel = product?.isAccessory ? 'Accessories' : 'Clothing';
  const genderLabel = (() => {
    if (!product?.gender || product.gender.length !== 1) return null;
    const isSchool = product.institutionType === 'school';
    return product.gender[0] === 'men' ? (isSchool ? "Boys'" : "Men's") : (isSchool ? "Girls'" : "Women's");
  })();
  // Same product type (e.g. bottles) from other institutions.
  const similarProducts = product
    ? sameCategory
        .filter(p => p.id !== product.id && p.category === product.category && p.institution !== product.institution)
        .slice(0, 8)
    : [];

  useEffect(() => {
    if (product) {
      const colorFromUrl = searchParams.get('color');
      const matched = colorFromUrl && product.colors?.some(c => c.name === colorFromUrl);
      setSelectedColor(matched ? colorFromUrl! : (product.colors?.[0]?.name || ''));
      setSelectedSize('');
      setMainImage(0);
      setQuantity(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  useEffect(() => {
    if (!product?.countdownEnd) return;
    const end = new Date(product.countdownEnd).getTime();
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
  }, [product?.countdownEnd]);

  useEffect(() => {
    if (!product?.id) return;
    setReviewsLoading(true);
    api.getProductReviews(product.id)
      .then(data => setReviews(data.reviews))
      .catch(() => setReviews([]))
      .finally(() => setReviewsLoading(false));
  }, [product?.id]);

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.product-info-col', { x: 40, opacity: 0, duration: 0.8, scrollTrigger: { trigger: sectionRef.current, start: 'top 70%' } });
    }, sectionRef);
    return () => ctx.revert();
  }, [product]);

  const displayImages = (() => {
    if (selectedColor && product?.colors) {
      const colorObj = product.colors.find(c => c.name === selectedColor);
      if (colorObj?.images && colorObj.images.length > 0) return colorObj.images;
    }
    return product?.images ?? [];
  })();

  if (loading) {
    return (
      <div className="mt-[72px] text-center py-20">
        <p className="text-[#666]">Loading product...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mt-[72px] text-center py-20">
        <h1 className="text-2xl font-bold mb-4">Product not found</h1>
        <Link to="/shop" className="underline text-sm">Back to shop</Link>
      </div>
    );
  }

  const inWishlist = isInWishlist(product.id, product.colors?.length ? (selectedColor || null) : null);
  // Mirrors addToCart's own matching key (CartContext.tsx) so this reflects
  // whether the exact color/size combo currently selected is already in the
  // bag — not just whether *something* was added at some point.
  const isInBag = cartItems.some(item => item.product.id === product.id && item.color === selectedColor && item.size === selectedSize);

  const handleAddToCart = () => {
    if (product.sizes?.length && !selectedSize) {
      showToast('Please select a size');
      return;
    }
    addToCart(product, selectedColor, selectedSize, quantity);
    showToast('Added to bag');
  };

  const handleBuyNow = () => {
    if (product.sizes?.length && !selectedSize) {
      showToast('Please select a size');
      return;
    }
    addToCart(product, selectedColor, selectedSize, quantity);
    showToast('Added to bag');
    navigate('/checkout');
  };

  return (
    <div className="mt-[72px]" ref={sectionRef}>
      {/* Breadcrumb — Home / top-level / gender clothing / category / product name,
          built from real product data (isAccessory, gender, category), matching
          the depth of a typical marketplace breadcrumb instead of just Home/Institution/Category. */}
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-4">
        <nav className="text-sm text-[#666]">
          <Link to="/" className="hover:underline">Home</Link>
          <span className="mx-2">/</span>
          <Link to="/shop" className="hover:underline">{topLevelLabel}</Link>
          {genderLabel && (
            <>
              <span className="mx-2">/</span>
              <Link to={`/shop?gender=${product.gender![0]}`} className="hover:underline">{genderLabel} {topLevelLabel}</Link>
            </>
          )}
          <span className="mx-2">/</span>
          <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:underline">{product.category}</Link>
          <span className="mx-2">/</span>
          <span className="text-[#1A1A1A] font-medium">
            {product.institution ? `${product.institution} ${product.category}` : product.name}
          </span>
          {product.institution && (
            <>
              <span className="mx-2 text-[#1A1A1A]">&gt;</span>
              <Link
                to={`/shop?institution=${encodeURIComponent(product.institution)}`}
                className="text-[#1A1A1A] font-medium hover:underline"
              >
                Visit {product.institution} Store
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Product Main */}
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Images */}
          <div className="grid grid-cols-[48px_minmax(0,1fr)] sm:grid-cols-[64px_minmax(0,1fr)] items-start lg:items-stretch gap-3">
            <div className="relative bg-[#E5E2E1] overflow-hidden cursor-zoom-in max-h-[55vh] lg:max-h-none lg:min-h-[60vh]" onClick={() => setZoomOpen(true)}>
              <img src={displayImages[mainImage]} alt={product.name} fetchPriority="high" className="w-full h-[55vh] lg:absolute lg:inset-0 lg:h-full object-contain p-6" />
              {product.badge && (
                <span className="absolute top-4 right-4 bg-[#1A1A1A] text-white text-xs font-medium px-3 py-1.5">{product.badge}</span>
              )}
              {displayImages.length > 1 && (
                <>
                  <button
                    onClick={e => { e.stopPropagation(); setMainImage(i => (i - 1 + displayImages.length) % displayImages.length); }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow transition-colors"
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); setMainImage(i => (i + 1) % displayImages.length); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow transition-colors"
                    aria-label="Next image"
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                    {displayImages.map((_, i) => (
                      <button
                        key={i}
                        onClick={e => { e.stopPropagation(); setMainImage(i); }}
                        className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === mainImage ? 'bg-[#1A1A1A] scale-125' : 'bg-[#1A1A1A]/30'}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="order-first self-start flex flex-col gap-2 max-h-[55vh] lg:max-h-[60vh] overflow-y-auto">
              {displayImages.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setMainImage(i)}
                  aria-label={`View product image ${i + 1}`}
                  aria-pressed={mainImage === i}
                  className={`shrink-0 bg-[#F5F5F5] border-2 rounded-md overflow-hidden ${mainImage === i ? 'border-[#1A1A1A]' : 'border-transparent'}`}
                >
                  <img src={img} alt="" loading="lazy" className="w-full aspect-[3/4] object-contain" />
                </button>
              ))}
            </div>
          </div>

          {/* Info */}
          <div className="product-info-col flex flex-col lg:min-h-[60vh]">
            <div className="mb-3">
              <h1 className="font-playfair text-2xl md:text-3xl font-bold tracking-normal">{product.name}</h1>
            </div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                {product.salePrice ? (
                  <>
                    <span className="text-2xl font-bold text-[#DC2626]">AED {product.salePrice.toFixed(2)}</span>
                    <span className="text-lg text-[#999] line-through">AED {product.price.toFixed(2)}</span>
                  </>
                ) : (
                  <span className="text-2xl font-bold">AED {product.price.toFixed(2)}</span>
                )}
              </div>
              <div className="flex items-center gap-3 text-[#666] shrink-0 pt-1">
                {product.institution && (
                  <Link
                    to={`/shop?institution=${encodeURIComponent(product.institution)}`}
                    className="text-sm font-medium text-[#1A1A1A] hover:underline whitespace-nowrap"
                  >
                    Visit {product.institution} Store
                  </Link>
                )}
                <button
                  onClick={() => {
                    const color = product.colors?.length ? (selectedColor || null) : null;
                    if (inWishlist) removeFromWishlist(product.id, color);
                    else addToWishlist(product, color);
                  }}
                  className="hover:text-[#1A1A1A] transition-colors"
                  title={inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
                >
                  <Heart size={20} fill={inWishlist ? 'currentColor' : 'none'} />
                </button>
                <div className="relative" ref={shareRef}>
                  <button
                    onClick={() => setShareOpen(o => !o)}
                    className="hover:text-[#1A1A1A] transition-colors"
                    title="Share"
                  >
                    <Share2 size={20} />
                  </button>
                  {shareOpen && (
                    <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-[#E5E5E5] shadow-lg z-50 py-1">
                      <button
                        onClick={handleCopyLink}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors text-left"
                      >
                        <Link2 size={16} /> Copy Link
                      </button>
                      <button
                        onClick={handleShareWhatsApp}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors text-left"
                      >
                        <MessageCircle size={16} /> WhatsApp
                      </button>
                      <button
                        onClick={handleShareFacebook}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors text-left"
                      >
                        <Facebook size={16} /> Facebook
                      </button>
                      <button
                        onClick={handleShareInstagram}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors text-left"
                      >
                        <Instagram size={16} /> Instagram
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {/* Rating */}
            {reviews.length > 0 && (() => {
              const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
              return (
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={16} fill={i < Math.round(avg) ? '#1A1A1A' : '#E5E5E5'} strokeWidth={0} />
                    ))}
                  </div>
                  <span className="text-sm text-[#666]">{avg.toFixed(1)} ({reviews.length} Reviews)</span>
                </div>
              );
            })()}

            <p className="text-sm text-[#666] leading-relaxed mb-4">{product.description}</p>

            <div className="mt-auto pt-4">
            {/* Stock */}
            <div className="flex items-center gap-2 mb-4">
              <Check size={16} className="text-green-600" />
              <span className="text-sm font-medium text-green-600">In stock</span>
            </div>

            {/* Social proof */}
            {/* <div className="flex items-center gap-4 text-sm text-[#666] mb-4">
              <span className="flex items-center gap-1"><Eye size={14} /> 35 people are viewing this right now</span>
              <span className="flex items-center gap-1"><Flame size={14} /> 33 sold in last 10 hours</span>
            </div> */}

            {/* Countdown */}
            {product.countdownEnd && (
              <div className="mb-5">
                <p className="text-sm text-[#DC2626] font-medium mb-2">Hurry up! Sale ends in:</p>
                <div className="flex items-center gap-2 text-sm">
                  {['days', 'hours', 'mins', 'secs'].map((unit, i) => (
                    <span key={unit} className="flex items-center">
                      <span className="border border-[#E5E5E5] px-2.5 py-1.5 font-medium">
                        {String(Object.values(countdown)[i]).padStart(2, '0')}
                      </span>
                      <span className="text-[10px] text-[#999] ml-1">{unit}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Color */}
            {product.colors && product.colors.length > 0 && (
              <div className="mb-5">
                <p className="text-sm font-medium mb-2">Color: {selectedColor}</p>
                <div className="flex items-center gap-2">
                  {product.colors.map(c => (
                    <button
                      key={c.name}
                      onClick={() => { setSelectedColor(c.name); setMainImage(0); }}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === c.name ? 'border-[#1A1A1A] ring-2 ring-[#1A1A1A] ring-offset-2' : 'border-[#E5E5E5]'}`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Size */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="mb-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Size: {selectedSize || 'Select a size'}</p>
                  <button onClick={() => setSizeGuideOpen(true)} className="text-xs underline text-[#666] flex items-center gap-1"><HelpCircle size={12} /> Size guide</button>
                </div>
                <div className="flex items-center gap-2">
                  {product.sizes.map(s => (
                    <button
                      key={s}
                      onClick={() => setSelectedSize(s)}
                      className={`min-w-[44px] px-3 py-2 text-sm font-medium border transition-all ${selectedSize === s ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]' : 'bg-white text-[#1A1A1A] border-[#E5E5E5] hover:border-[#1A1A1A]'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Add to Bag */}
            <div className="grid grid-cols-2 gap-3">
            <button
              onClick={isInBag ? () => navigate('/cart') : handleAddToCart}
              className="w-full flex items-center justify-center gap-2 bg-[#1A1A1A] text-white text-sm font-semibold uppercase tracking-wider py-3.5 hover:bg-[#333] transition-colors"
            >
              {isInBag ? <>Go to Bag <ArrowRight size={16} /></> : <><ShoppingBag size={16} /> Add to Bag</>}
            </button>

            {/* Buy Now */}
            <button
              onClick={handleBuyNow}
              className="w-full bg-white text-[#1A1A1A] border border-[#1A1A1A] text-sm font-semibold uppercase tracking-wider py-3.5 hover:bg-[#1A1A1A] hover:text-white transition-colors"
            >
              Buy Now
            </button>
            </div>
            </div>
          </div>
        </div>

        {/* Trust badges */}
        <div className="flex items-center justify-between gap-2 mt-10 border border-[#E5E5E5] rounded-lg px-4 py-4 bg-[#FAFAFA]">
          {TRUST_BADGES.map(({ icon: Icon, label }) => (
            <div key={label} className="flex-1 flex flex-col items-center text-center gap-1.5">
              <Icon size={20} className="text-[#1A1A1A]" />
              <span className="text-[11px] text-[#666] leading-tight">{label}</span>
            </div>
          ))}
        </div>

        {/* Reviews Section */}
        {(reviewsLoading || reviews.length > 0) && (
        <div className="mt-16 border-t border-[#E5E5E5] pt-10">
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-playfair text-2xl md:text-3xl font-bold tracking-normal uppercase">Customer Reviews</h2>
            <span className="text-sm text-[#999]">{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</span>
          </div>

          {reviewsLoading ? (
            <div className="flex flex-col gap-4">
              {[1, 2].map(i => (
                <div key={i} className="h-24 bg-[#F5F5F5] animate-pulse" />
              ))}
            </div>
          ) : (() => {
            const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
            const breakdown = [5, 4, 3, 2, 1].map(star => ({
              star,
              count: reviews.filter(r => r.rating === star).length,
              pct: Math.round((reviews.filter(r => r.rating === star).length / reviews.length) * 100),
            }));
            return (
              <div>
                {/* Summary */}
                <div className="flex flex-col sm:flex-row gap-8 mb-10 pb-10 border-b border-[#E5E5E5]">
                  {/* Big avg */}
                  <div className="flex flex-col items-center justify-center min-w-[140px] bg-[#F9F9F9] border border-[#E5E5E5] px-8 py-6">
                    <span className="text-5xl font-bold tracking-tight text-[#1A1A1A]">{avg.toFixed(1)}</span>
                    <div className="flex gap-0.5 my-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={16} fill={i < Math.round(avg) ? '#1A1A1A' : '#E5E5E5'} strokeWidth={0} />
                      ))}
                    </div>
                    <span className="text-xs text-[#999] uppercase tracking-wider">{reviews.length} Reviews</span>
                  </div>

                  {/* Breakdown bars */}
                  <div className="flex-1 flex flex-col justify-center gap-2.5">
                    {breakdown.map(({ star, count, pct }) => (
                      <div key={star} className="flex items-center gap-3">
                        <div className="flex gap-0.5 shrink-0">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} size={11} fill={i < star ? '#1A1A1A' : '#E5E5E5'} strokeWidth={0} />
                          ))}
                        </div>
                        <div className="flex-1 h-1.5 bg-[#E5E5E5] rounded-full overflow-hidden">
                          <div className="h-full bg-[#1A1A1A] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-[#999] w-8 text-right shrink-0">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Review cards */}
                <div className="flex flex-col gap-6">
                  {reviews.map(review => {
                    const user = review.userId as unknown as { firstName?: string; lastName?: string };
                    const firstName = user?.firstName || '';
                    const lastName = user?.lastName || '';
                    const name = [firstName, lastName].filter(Boolean).join(' ') || 'Customer';
                    const initials = [firstName[0], lastName[0]].filter(Boolean).join('').toUpperCase() || 'C';
                    return (
                      <div key={review._id} className="border border-[#E5E5E5] p-5">
                        <div className="flex items-start gap-4">
                          {/* Avatar */}
                          <div className="w-9 h-9 rounded-full bg-[#1A1A1A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-sm font-semibold text-[#1A1A1A]">{name}</span>
                              <span className="text-xs text-[#999] shrink-0">{new Date(review.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                            </div>
                            <div className="flex gap-0.5 mb-2">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star key={i} size={13} fill={i < review.rating ? '#1A1A1A' : '#E5E5E5'} strokeWidth={0} />
                              ))}
                            </div>
                            <p className="text-sm text-[#555] leading-relaxed">{review.comment}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
        )}
      </div>

      {/* Visit Store */}
      <div className="pt-12">
        <CollectionRow title={`Visit ${product.institution} Store`} products={completeCollection} />
      </div>

      {/* Other Similar Products */}
      <div className="pt-12">
        <CollectionRow title={`${pluralizeCategory(product.category)} From Other Universities`} products={similarProducts} />
      </div>

      {/* Size Guide */}
      {sizeGuideOpen && (
        <SizeGuideDrawer
          product={product}
          image={displayImages[mainImage] ?? displayImages[0]}
          selectedSize={selectedSize}
          onSelect={setSelectedSize}
          onClose={() => setSizeGuideOpen(false)}
          inWishlist={inWishlist}
          onToggleWishlist={() => {
            const color = product.colors?.length ? (selectedColor || null) : null;
            if (inWishlist) removeFromWishlist(product.id, color);
            else addToWishlist(product, color);
          }}
          onAddToBag={handleAddToCart}
        />
      )}

      {/* Zoom Modal */}
      {zoomOpen && (
        <ZoomLightbox
          images={displayImages}
          name={product.name}
          current={mainImage}
          onChange={setMainImage}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
}
