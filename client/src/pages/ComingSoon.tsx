import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';

export default function ComingSoon({ title }: { title: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
      <Construction className="text-gold-500" size={40} strokeWidth={1.5} />
      <h1 className="mt-6 font-display text-3xl text-navy-800">{title}</h1>
      <p className="mt-3 text-sm text-charcoal-700/60">
        This section is being crafted. Browse our fabrics once the collection is live.
      </p>
      <Link to="/" className="mt-8 rounded-sm bg-navy-800 px-8 py-3 text-sm uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
        Back to Home
      </Link>
    </div>
  );
}
