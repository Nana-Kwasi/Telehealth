import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { abs, metaTags, pageFor, structuredData } from '../../utils/seoData';

/**
 * Keeps the page's title and search tags right while someone moves around the
 * site. The first page's tags are already in the HTML (scripts/seo.js); this
 * replaces them on each move. Pages not listed in constants/seoPages.js — sign-in,
 * dashboards, bookings, anything with a person's details — are noindex and
 * carry only the platform name in the browser tab.
 */
export default function Seo({ siteName = 'NessaHub' }) {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = pageFor(pathname);
    // The tab follows the platform name set in System Config → General.
    document.title = page ? page.title.replace(/NessaHub/g, siteName) : siteName;

    document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove());
    const add = (tag, attrs, text) => {
      const el = document.createElement(tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      el.setAttribute('data-seo', '');
      if (text) el.textContent = text;
      document.head.appendChild(el);
    };
    metaTags(page).forEach(([attr, key, content]) => add('meta', { [attr]: key, content }));
    if (page) {
      add('link', { rel: 'canonical', href: abs(page.path) });
      add('script', { type: 'application/ld+json' }, JSON.stringify(structuredData(page)));
    }
  }, [pathname, siteName]);

  return null;
}
