/*
 * What search engines and link previews are told about each public page.
 * Used twice: by scripts/seo.js at build time (so the tags are in the page
 * before any JavaScript runs) and by component/Common/Seo.js while browsing.
 * The import keeps its .js ending because the build script loads this with plain Node (22+).
 *
 * A page that is not listed in constants/seoPages.js is private: noindex.
 */
import base from '../constants/seoPages.js';
import articles from '../content/articles.js';

articles.forEach((a) => {
  if (!a.reviewedBy || !/^\d{4}-\d{2}-\d{2}$/.test(a.reviewedOn || '')) throw new Error(`Article "${a.slug}" has not been reviewed by a clinician`);
});

const healthPages = articles.length ? [{
  path: '/health', name: 'Health articles', type: 'CollectionPage', title: 'Health Articles for Ghana | NessaHub',
  description: 'Clear answers to common health questions in Ghana, each one checked by a clinician.',
}, ...articles.map((a) => ({ path: `/health/${a.slug}`, name: a.title, type: 'MedicalWebPage', title: `${a.title} | NessaHub`, description: a.description, article: a }))] : [];

const seo = Object.assign({}, base, { pages: base.pages.concat(healthPages) });

const abs = (path) => `${seo.siteUrl}${path}`;

function pageFor(pathname) {
  const path = String(pathname || '/').replace(/\/+$/, '') || '/';
  return seo.pages.find((p) => p.path === path) || null;
}

/** Schema.org data. Only facts the site itself states. */
function structuredData(page) {
  const orgId = abs('/#organization');
  const siteId = abs('/#website');
  const url = abs(page.path);
  const home = page.path === '/';
  const graph = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: seo.siteName,
      url: abs('/'),
      logo: { '@type': 'ImageObject', url: abs(seo.logo), width: 660, height: 240 },
      image: abs(seo.image),
      description: seo.pages[0].description,
      email: seo.supportEmail,
      address: { '@type': 'PostalAddress', addressLocality: 'Accra', addressCountry: 'GH' },
      areaServed: { '@type': 'Country', name: 'Ghana' },
      contactPoint: {
        '@type': 'ContactPoint', contactType: 'customer support', email: seo.supportEmail, url: abs('/contact'), availableLanguage: 'English',
      },
    },
    { '@type': 'WebSite', '@id': siteId, name: seo.siteName, url: abs('/'), inLanguage: 'en', publisher: { '@id': orgId } },
    {
      '@type': page.type || 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      inLanguage: 'en',
      isPartOf: { '@id': siteId },
      ...(page.article ? {
        lastReviewed: page.article.reviewedOn,
        reviewedBy: { '@type': 'Person', name: page.article.reviewedBy },
        publisher: { '@id': orgId },
      } : { about: { '@id': orgId } }),
      primaryImageOfPage: { '@type': 'ImageObject', url: abs(seo.image) },
      ...(home ? {} : { breadcrumb: { '@id': `${url}#breadcrumb` } }),
    },
  ];
  if (!home) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    });
  }
  const services = home ? seo.pages.filter((p) => p.service) : [page].filter((p) => p.service);
  services.forEach((p) => graph.push({
    '@type': 'Service',
    '@id': `${abs(p.path)}#service`,
    name: p.service.name,
    description: p.description,
    url: abs(p.path),
    provider: { '@id': orgId },
    areaServed: { '@type': 'Country', name: 'Ghana' },
  }));
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** [attribute, key, content] for every meta tag of a page. */
function metaTags(page) {
  if (!page) return [['name', 'robots', 'noindex, nofollow']];
  return [
    ['name', 'description', page.description],
    ['name', 'robots', 'index, follow, max-image-preview:large'],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', seo.siteName],
    ['property', 'og:locale', 'en_GB'],
    ['property', 'og:title', page.title],
    ['property', 'og:description', page.description],
    ['property', 'og:url', abs(page.path)],
    ['property', 'og:image', abs(seo.image)],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', seo.imageAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', page.title],
    ['name', 'twitter:description', page.description],
    ['name', 'twitter:image', abs(seo.image)],
    ['name', 'twitter:image:alt', seo.imageAlt],
  ];
}

export { seo, abs, pageFor, structuredData, metaTags };
