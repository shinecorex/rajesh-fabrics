import ShopCatalog from '../components/ShopCatalog';
import { useSeo } from '../hooks/useSeo';

export default function Shop() {
  useSeo({ title: 'Shop Fabrics', description: 'Browse premium men\'s formal fabrics — suiting, shirting and occasion textiles.', canonical: '/shop' });
  return <ShopCatalog title="Shop Fabrics" subtitle="Premium textiles for the discerning wardrobe" />;
}
