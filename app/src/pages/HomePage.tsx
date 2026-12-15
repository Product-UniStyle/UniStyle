import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProductList } from '@/hooks/useProducts';
import { api } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { showToast } from '@/components/ToastContainer';
import type { Product } from '@/data/products';
import { universityLogos } from '@/data/institutions';

function HeroSection() {
  return (
    <section className="relative w-full h-[calc(100vh-72px)] overflow-hidden mt-[72px]">
      <div className="absolute inset-0">
        <img src="/hero-img.png" alt="University merchandise" className="w-full h-full object-cover" />
      </div>
      <div className="relative z-10 h-full flex items-center max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="max-w-[600px]">
          <h1
            aria-label="Drip for the Degree"
            className="mb-8 flex items-end whitespace-nowrap font-normal text-[#031126]"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: 'clamp(8px, 1vw, 16px)' }}
          >
            <span aria-hidden="true" className="text-[19em] leading-[0.75] tracking-[-0.065em]">D</span>
            <span aria-hidden="true" className="flex flex-col">
              <span className="relative top-[0.55em] pl-[0.2em] text-[4em] leading-[1.2] tracking-[-0.045em] [word-spacing:-0.1em]">rip for the</span>
              <span className="text-[10em] leading-[0.85] tracking-[-0.055em]">egree</span>
            </span>
          </h1>
          {/* <Link
            to="/shop"
            className="font-playfair inline-block bg-[#1B2A6B] text-white text-sm font-normal tracking-widest uppercase px-8 py-4 hover:bg-[#162050] transition-colors"
          >
            Shop Collection
          </Link> */}
        </div>
      </div>
    </section>
  );
}

const categoryTiles = [
  { name: 'Hoodies', category: 'Hoodie', image: '/Hoodies.jpeg' },
  { name: 'Sweatshirts', category: 'Sweatshirt', image: '/SweatShirt.jpeg' },
  { name: 'T-Shirts', category: 'T-Shirt', image: '/T-Shirt.jpeg' },
  { name: 'Bottoms', category: 'Bottoms', image: '/Bottom.jpeg' },
  { name: 'Caps', category: 'Caps', image: '/Caps.jpeg' },
  { name: 'Accessories', category: 'Accessories', image: '/Accesories.jpeg' },
];

function CategoriesSection() {
  return (
    <section className="pt-12 md:pt-16 pb-20 md:pb-28">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="relative inline-block w-full text-center mb-24">
          <h2 className="font-playfair text-5xl md:text-6xl lg:text-7xl font-normal tracking-widest text-[#1B2A6B] relative z-10">CATEGORIES</h2>
          <img src="/highlight.png" alt="" className="absolute left-[49%] -translate-x-1/2 bottom-0 translate-y-[53%] scale-y-[0.3] w-[68%] object-contain pointer-events-none" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {categoryTiles.map(c => (
            <Link key={c.name} to={`/shop?category=${encodeURIComponent(c.category)}`} className="group block text-center">
              <div className="bg-[#F5F5F5] overflow-hidden mb-6">
                <img
                  src={c.image}
                  alt={c.name}
                  className="w-full aspect-square object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <span className="font-playfair text-2xl md:text-3xl font-semibold uppercase tracking-widest text-[#1B2A6B]">{c.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedProductsSection() {
  const { products } = useProductList({ featured: true, limit: 3 });
  const { addToCart } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const [current, setCurrent] = useState(0);
  const featured = products.slice(0, 3);
  const active = featured[current];
  const activeInWishlist = active ? isInWishlist(active.id) : false;

  useEffect(() => {
    if (featured.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % featured.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [featured.length]);

  return (
    <section className="bg-[#1A1A1A] text-white">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16 md:py-20 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
        <h2 className="font-playfair text-5xl md:text-6xl lg:text-7xl font-normal tracking-widest text-center leading-[1.4]">
          <span className="block mb-3">FEATURED</span>PRODUCTS!
        </h2>
        <div className="flex justify-center">
          <div className="group relative bg-white p-4 max-w-[440px] w-full">
            <img
              src={active?.images?.[0] ?? '/product-wool-coat.jpg'}
              alt={active?.name ?? 'Featured product'}
              className="w-full aspect-square object-cover"
            />
            {active && (
              <div className="absolute bottom-10 left-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-300">
                <button
                  onClick={() => { addToCart(active); showToast('Added to bag'); }}
                  className="flex-1 bg-[#1A1A1A] text-white text-[11px] font-semibold uppercase tracking-wider py-2.5 hover:bg-[#333] transition-colors"
                >
                  Add to Bag
                </button>
                <button
                  onClick={() => {
                    if (activeInWishlist) removeFromWishlist(active.id);
                    else addToWishlist(active);
                  }}
                  className={`w-10 flex items-center justify-center border ${activeInWishlist ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]' : 'bg-white text-[#1A1A1A] border-[#E5E5E5]'} hover:bg-[#1A1A1A] hover:text-white transition-colors`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill={activeInWishlist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
              </div>
            )}
            {featured.length > 1 && (
              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-2">
                {featured.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => setCurrent(i)}
                    aria-label={`Show ${p.name}`}
                    className={`w-2 h-2 rounded-full transition-colors ${i === current ? 'bg-[#1A1A1A]' : 'bg-[#1A1A1A]/25'}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ProductTile({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const inWishlist = isInWishlist(product.id);

  return (
    <div className="group">
      <div className="relative bg-[#F5F5F5] overflow-hidden">
        <Link to={`/product/${product.slug}`}>
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full aspect-square object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </Link>
        <div className="absolute bottom-0 left-0 right-0 p-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-300">
          <button
            onClick={() => { addToCart(product); showToast('Added to bag'); }}
            className="flex-1 bg-[#1A1A1A] text-white text-[11px] font-semibold uppercase tracking-wider py-2.5 hover:bg-[#333] transition-colors"
          >
            Add to Bag
          </button>
          <button
            onClick={() => {
              if (inWishlist) removeFromWishlist(product.id);
              else addToWishlist(product);
            }}
            className={`w-10 flex items-center justify-center border ${inWishlist ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]' : 'bg-white text-[#1A1A1A] border-[#E5E5E5]'} hover:bg-[#1A1A1A] hover:text-white transition-colors`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={inWishlist ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          </button>
        </div>
      </div>
      <div className="mt-3 text-center">
        <Link to={`/product/${product.slug}`} className="text-base font-medium text-[#1A1A1A] hover:underline">
          {product.name}
        </Link>
        <div className="mt-1">
          {product.salePrice ? (
            <>
              <span className="text-sm font-semibold mr-2">AED {product.salePrice.toFixed(2)}</span>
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

function BestSellersSection() {
  const { products } = useProductList({ limit: 6 });
  const bestSellers = products.slice(0, 6);

  return (
    <section className="pt-12 md:pt-16 pb-20 md:pb-28">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="relative inline-block w-full text-center mb-24">
          <h2 className="font-playfair text-5xl md:text-6xl lg:text-7xl font-normal tracking-widest text-[#1B2A6B] relative z-10">BEST SELLERS</h2>
          <img src="/highlight.png" alt="" className="absolute left-[49%] -translate-x-1/2 bottom-0 translate-y-[53%] scale-y-[0.3] w-[77%] object-contain pointer-events-none" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 lg:gap-8">
          {bestSellers.map(p => <ProductTile key={p.id} product={p} />)}
        </div>
      </div>
    </section>
  );
}

const universities = universityLogos;

function UniversitiesSection() {
  const [selectedType, setSelectedType] = useState<'university' | 'school'>('university');
  // The school names come from the server's short list instead of downloading
  // every product just to read their names.
  const [schools, setSchools] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    api.getCategories()
      .then(res => { if (active) setSchools(res.schools); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const typeButtonClass = (type: 'university' | 'school') =>
    `font-playfair inline-block text-sm font-normal tracking-widest uppercase px-8 py-4 transition-colors ${
      selectedType === type
        ? 'bg-[#1B2A6B] text-white'
        : 'bg-transparent text-[#1B2A6B] border border-[#1B2A6B] hover:bg-[#1B2A6B] hover:text-white'
    }`;

  return (
    <section className="bg-[#F0EDE8] py-20 md:py-28">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <h2 className="font-playfair text-4xl md:text-5xl lg:text-6xl font-normal text-center text-[#1B2A6B] tracking-widest mb-8">
          SEARCH BY OUR TOP
        </h2>
        <div className="flex items-center justify-center gap-6 mb-12">
          <button type="button" onClick={() => setSelectedType('university')} className={typeButtonClass('university')}>
            University
          </button>
          <button type="button" onClick={() => setSelectedType('school')} className={typeButtonClass('school')}>
            School
          </button>
        </div>
        {selectedType === 'university' ? (
          <div className="grid grid-cols-3 gap-6">
            {universities.map(u => (
              <Link
                key={u.name}
                to={`/shop?institution=${encodeURIComponent(u.name)}`}
                className="group bg-[#F0EDE8] aspect-[4/3] flex items-center justify-center p-6 hover:bg-white transition-colors"
              >
                <img
                  src={u.logo}
                  alt={u.name}
                  className="w-full aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </Link>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            {schools.length === 0 ? (
              <p className="col-span-3 text-center text-[#666]">No schools available yet.</p>
            ) : (
              schools.map(name => (
                <Link
                  key={name}
                  to={`/shop?institution=${encodeURIComponent(name)}`}
                  className="group bg-[#F0EDE8] aspect-[4/3] flex items-center justify-center p-6 text-center hover:bg-white transition-colors"
                >
                  <span className="font-playfair text-lg text-[#1B2A6B] group-hover:scale-105 transition-transform duration-300">{name}</span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoriesSection />
      <FeaturedProductsSection />
      <BestSellersSection />
      <UniversitiesSection />
    </>
  );
}
