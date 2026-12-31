import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Truck, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { PublicCategory, StoreProduct, ShopSettings } from '../api/client';
import { ProductCard, ProductImage } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.12, duration: 0.7, ease: 'easeOut' as const } }),
};

export default function Home() {
  useSeo({ title: 'Rajesh Fabrics — Premium Men\'s Formal Fabrics, Hyderabad', canonical: '/' });
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [featured, setFeatured] = useState<StoreProduct[]>([]);
  const [newArrivals, setNewArrivals] = useState<StoreProduct[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});

  useEffect(() => {
    api.get<{ categories: PublicCategory[] }>('/api/categories')
      .then((d) => setCategories(d.categories.filter((c) => (c._count?.products ?? 0) > 0 || c.children?.length))).catch(() => {});
    api.get<{ products: StoreProduct[] }>('/api/products/featured')
      .then((d) => setFeatured(d.products)).catch(() => {});
    api.get<{ products: StoreProduct[] }>('/api/products/new-arrivals')
      .then((d) => setNewArrivals(d.products)).catch(() => {});
    api.get<ShopSettings>('/api/settings/public')
      .then((d) => setSettings(d.settings)).catch(() => {});
  }, []);

  const tagline = settings['shop.tagline'];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-950 text-ivory-50">
        <div className="absolute inset-0 opacity-30"
          style={{ background: 'radial-gradient(ellipse at 70% 20%, #b08d3e33, transparent 55%), radial-gradient(ellipse at 20% 80%, #2a3a5f88, transparent 60%)' }} />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-24 lg:grid-cols-2 lg:py-36">
          <motion.div initial="hidden" animate="show" className="flex flex-col justify-center">
            <motion.p variants={fadeUp} custom={0} className="mb-4 text-xs font-medium uppercase tracking-[0.4em] text-gold-400">
              Hyderabad's Premium Fabric House
            </motion.p>
            <motion.h1 variants={fadeUp} custom={1} className="font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              Woven for the<br />discerning <em className="text-gold-300">gentleman</em>
            </motion.h1>
            <motion.p variants={fadeUp} custom={2} className="mt-6 max-w-md text-ivory-50/70">
              {tagline ?? 'Luxury men\'s formal fabrics — suiting, shirting and occasion wear textiles, curated with precision and delivered to your doorstep.'}
            </motion.p>
            <motion.div variants={fadeUp} custom={3} className="mt-10 flex flex-wrap gap-4">
              <Link to="/shop" className="group inline-flex items-center gap-2 bg-gold-500 px-8 py-4 text-sm font-medium uppercase tracking-widest text-white transition-colors hover:bg-gold-600">
                Shop Collection <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/categories" className="inline-flex items-center gap-2 border border-ivory-50/30 px-8 py-4 text-sm uppercase tracking-widest text-ivory-50 transition-colors hover:border-gold-400 hover:text-gold-300">
                Explore Fabrics
              </Link>
            </motion.div>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.9 }}
            className="relative hidden items-center justify-center lg:flex">
            <div className="hairline-gold absolute h-[420px] w-[420px] rotate-45 border-gold-400/20" />
            <div className="hairline-gold absolute h-[340px] w-[340px] -rotate-12 border-gold-400/30" />
            <div className="relative flex h-80 w-80 items-center justify-center rounded-full border border-gold-400/40 bg-navy-900/60">
              <Sparkles className="text-gold-400" size={64} strokeWidth={1} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-20">
          <div className="mb-10 flex items-end justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-600">Curated for you</p>
              <h2 className="mt-2 font-display text-3xl text-navy-800 sm:text-4xl">Shop by Category</h2>
            </div>
            <Link to="/categories" className="link-underline hidden text-sm uppercase tracking-widest text-gold-600 sm:block">View all</Link>
          </div>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {categories.slice(0, 8).map((c, i) => {
              const img = c.imageUrl;
              return (
                <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.5 }}>
                  <Link to={`/category/${c.slug}`} className="group block">
                    <div className="relative aspect-[4/5] overflow-hidden bg-ivory-100">
                      {img ? (
                        <ProductImage src={img} alt={c.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950">
                          <span className="font-display text-5xl text-gold-500/30">{c.name.charAt(0)}</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-4">
                        <h3 className="font-display text-lg text-ivory-50">{c.name}</h3>
                        <p className="text-xs text-ivory-50/60">{c._count?.products ?? 0} fabrics</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured products */}
      {featured.length > 0 && (
        <section className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="mb-10 flex items-end justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-600">Handpicked</p>
                <h2 className="mt-2 font-display text-3xl text-navy-800 sm:text-4xl">Featured Fabrics</h2>
              </div>
              <Link to="/shop?featured=true" className="link-underline hidden text-sm uppercase tracking-widest text-gold-600 sm:block">View all</Link>
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
              {featured.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          </div>
        </section>
      )}

      {/* Brand story */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="font-display text-3xl text-navy-800 sm:text-4xl">
          The fabric is the foundation.<br />Everything else is tailoring.
        </motion.h2>
        <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.2 }}
          className="mx-auto mt-6 max-w-2xl text-charcoal-700/70">
          From boardroom suiting to wedding-season formalwear, Rajesh Fabrics brings you
          mill-fresh textiles with honest pricing and expert guidance — right here in Hyderabad.
        </motion.p>
        <Link to="/shop" className="link-underline mt-8 inline-block text-sm font-medium uppercase tracking-widest text-gold-600">
          View the collection
        </Link>
      </section>

      {/* Quality strip */}
      <section className="border-y border-ivory-200 bg-ivory-100/60">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-12 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: 'Quality Assured', text: 'Every fabric inspected for weave, finish and colour before dispatch' },
            { icon: Truck, title: 'Pan-India Delivery', text: 'Carefully packed and shipped across India' },
            { icon: Sparkles, title: 'Premium Curation', text: 'Handpicked textiles for formal menswear' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-4">
              <div className="rounded-full bg-gold-500/10 p-3 text-gold-600"><Icon size={22} /></div>
              <div>
                <h3 className="font-display text-lg text-navy-800">{title}</h3>
                <p className="text-sm text-charcoal-700/70">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* New arrivals */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-20">
          <div className="mb-10 flex items-end justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-600">Fresh in</p>
              <h2 className="mt-2 font-display text-3xl text-navy-800 sm:text-4xl">New Arrivals</h2>
            </div>
            <Link to="/shop?sort=newest" className="link-underline hidden text-sm uppercase tracking-widest text-gold-600 sm:block">View all</Link>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {newArrivals.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        </section>
      )}

      {/* Contact CTA */}
      <section className="bg-navy-950 py-20 text-center text-ivory-50">
        <div className="mx-auto max-w-2xl px-6">
          <h2 className="font-display text-3xl">Questions about a fabric?</h2>
          <p className="mt-4 text-ivory-50/60">Our team in Hyderabad is happy to help you choose the right textile for your garment.</p>
          <div className="mt-8 flex justify-center gap-4">
            <Link to="/contact" className="bg-gold-500 px-8 py-3.5 text-sm font-medium uppercase tracking-widest text-white hover:bg-gold-600">Contact Us</Link>
            <Link to="/shop" className="border border-ivory-50/30 px-8 py-3.5 text-sm uppercase tracking-widest hover:border-gold-400 hover:text-gold-300">Browse Fabrics</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
