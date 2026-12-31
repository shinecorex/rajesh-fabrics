import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.12, duration: 0.7, ease: 'easeOut' as const } }),
};

export default function Home() {
  return (
    <div>
      {/* Editorial hero */}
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
              Luxury men's formal fabrics — suiting, shirting and occasion wear textiles, curated with precision and delivered to your doorstep.
            </motion.p>
            <motion.div variants={fadeUp} custom={3} className="mt-10 flex flex-wrap gap-4">
              <Link to="/shop" className="group inline-flex items-center gap-2 bg-gold-500 px-8 py-4 text-sm font-medium uppercase tracking-widest text-white transition-colors hover:bg-gold-600">
                Explore Collection <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/categories" className="inline-flex items-center gap-2 border border-ivory-50/30 px-8 py-4 text-sm uppercase tracking-widest text-ivory-50 transition-colors hover:border-gold-400 hover:text-gold-300">
                Browse Categories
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

      {/* Trust strip */}
      <section className="border-b border-ivory-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-10 sm:grid-cols-3">
          {[
            { icon: Truck, title: 'Pan-India Delivery', text: 'Carefully packed and shipped across India' },
            { icon: ShieldCheck, title: 'Quality Assured', text: 'Every fabric inspected before dispatch' },
            { icon: Sparkles, title: 'Premium Curation', text: 'Handpicked textiles for formalwear' },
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

      {/* Editorial statement */}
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
    </div>
  );
}
