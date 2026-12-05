import { useEffect } from 'react';

interface DocumentMetaOptions {
  readonly title: string;
  readonly description?: string;
  readonly noIndex?: boolean;
  readonly jsonLd?: Record<string, unknown> | null;
}

function upsertMeta(name: string, content: string): void {
  let tag = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = name;
    document.head.appendChild(tag);
  }
  tag.content = content;
}

function upsertCanonical(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

/**
 * Synchronizes `<title>`, meta description, robots directives (`noindex` on Admin/private routes),
 * canonical link, and optional JSON-LD structured data on route navigation.
 */
export function useDocumentMeta({
  title,
  description,
  noIndex = false,
  jsonLd = null,
}: DocumentMetaOptions): void {
  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd).replace(/</g, '\\u003c') : null;

  useEffect(() => {
    document.title = title;
    if (description) {
      upsertMeta('description', description);
    }
    upsertMeta('robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    if (typeof window !== 'undefined' && !noIndex) {
      upsertCanonical(`${window.location.origin}${window.location.pathname}`);
    }

    const scriptId = 'modforge-structured-data';
    const existing = document.getElementById(scriptId);
    if (jsonLdSerialized) {
      const script = (existing as HTMLScriptElement | null) ?? document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = jsonLdSerialized;
      if (!existing) document.head.appendChild(script);
    } else if (existing) {
      existing.remove();
    }

    return () => {
      const node = document.getElementById(scriptId);
      if (node && jsonLdSerialized) {
        node.remove();
      }
    };
  }, [title, description, noIndex, jsonLdSerialized]);
}

