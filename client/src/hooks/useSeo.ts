import { useEffect } from 'react';

interface SeoOptions {
  title: string;
  description?: string;
  canonical?: string;
  ogImage?: string;
  noindex?: boolean;
  jsonLd?: object | object[];
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/** Page-level SEO: title, meta description, canonical, OG tags, JSON-LD. */
export function useSeo({ title, description, canonical, ogImage, noindex, jsonLd }: SeoOptions) {
  useEffect(() => {
    document.title = title.includes('Rajesh') ? title : `${title} — Rajesh Fabrics`;
    const desc = description ?? 'Premium men\'s formal fabrics from Rajesh Fabrics, Hyderabad.';
    upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:title', document.title);
    upsertMeta('property', 'og:description', desc);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    if (canonical) {
      setLink('canonical', canonical);
      upsertMeta('property', 'og:url', canonical);
    }
    if (ogImage) upsertMeta('property', 'og:image', ogImage);

    let ldScript: HTMLScriptElement | null = null;
    if (jsonLd) {
      ldScript = document.createElement('script');
      ldScript.type = 'application/ld+json';
      ldScript.text = JSON.stringify(jsonLd);
      document.head.appendChild(ldScript);
    }
    return () => { ldScript?.remove(); };
  }, [title, description, canonical, ogImage, noindex, jsonLd]);
}
