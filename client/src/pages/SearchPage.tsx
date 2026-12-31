import { useSearchParams } from 'react-router-dom';
import ShopCatalog from '../components/ShopCatalog';
import { useSeo } from '../hooks/useSeo';

export default function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  useSeo({
    title: q ? `Search: ${q}` : 'Search',
    description: `Search results for “${q}” at Rajesh Fabrics.`,
    canonical: `/search?q=${encodeURIComponent(q)}`,
    noindex: true,
  });
  return <ShopCatalog title={q ? `Results for “${q}”` : 'Search'} />;
}
