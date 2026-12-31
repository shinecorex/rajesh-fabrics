import { Link } from 'react-router-dom';

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="flex flex-col items-center leading-none">
      <span className={`font-display text-2xl font-semibold tracking-wide ${dark ? 'text-ivory-50' : 'text-navy-800'}`}>
        RAJESH <span className="text-gold-500">FABRICS</span>
      </span>
      <span className={`mt-0.5 text-[10px] uppercase tracking-[0.35em] ${dark ? 'text-ivory-50/60' : 'text-charcoal-700/60'}`}>
        Hyderabad · Est. Premium Textiles
      </span>
    </Link>
  );
}
