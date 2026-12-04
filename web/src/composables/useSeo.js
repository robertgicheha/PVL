import { router } from '../router.js';

/** Title (≤ 60), description (≤ 155), canonical, social tags, breadcrumbs and JSON-LD for a page. */
export function usePageSeo({ title, description, image, type = 'website', crumbs = [], schema = [], noindex = false, canonical = '' }) {
  const base = useRuntimeConfig().public.siteUrl.replace(/\/$/, '');
  // The router itself, not inject(): this runs after the page has awaited its data.
  const route = router.currentRoute.value;
  const own = base + (route.path === '/' ? '/' : route.path);
  const url = canonical ? (canonical.startsWith('/') ? base + canonical : canonical) : own;
  const clip = (text, max) => (text && text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text || '');
  const fullTitle = clip(title, 60);
  const summary = clip(description, 155);
  const picture = base + (image || '/brand/og.jpg');

  useSeoMeta({
    title: fullTitle, description: summary, ogTitle: fullTitle, ogDescription: summary, ogType: type, ogUrl: url,
    ogImage: picture, ogSiteName: 'Pawil Ventures', ogLocale: 'en_KE', twitterCard: 'summary_large_image',
    robots: noindex ? 'noindex, follow' : 'index, follow',
  });

  const graph = [...schema];
  if (crumbs.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [['Home', '/'], ...crumbs].map(([name, path], i) => ({
        '@type': 'ListItem', position: i + 1, name, item: base + path,
      })),
    });
  }
  useHead({
    link: [{ rel: 'canonical', href: url }],
    script: graph.length
      ? [{
        type: 'application/ld+json',
        // "<" is escaped so content can never close the script tag.
        innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c'),
      }]
      : [],
  });
}

export function businessSchema(site, base) {
  return {
    '@type': ['LocalBusiness', 'GeneralContractor'],
    '@id': `${base}/#business`,
    name: 'Pawil Ventures Limited',
    url: base,
    logo: `${base}/brand/logo.png`,
    image: `${base}/brand/og.jpg`,
    telephone: site.phone,
    email: site.email,
    address: {
      '@type': 'PostalAddress', streetAddress: 'Janla Building, Namanga Road',
      addressLocality: 'Kitengela', addressRegion: 'Kajiado', addressCountry: 'KE',
    },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '17:00',
    },
    areaServed: ['Nairobi', 'Kitengela', 'Kajiado County', 'Thika', 'Kitale'],
    sameAs: Object.values(site.socials || {}),
    // Only reviews that have a recorded star rating are marked up, and only as many as are real.
    ...(site.ratings
      ? {
        aggregateRating: { '@type': 'AggregateRating', ratingValue: site.ratings.average, reviewCount: site.ratings.count, bestRating: 5, worstRating: 1 },
        review: site.ratings.reviews.map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.name }, reviewBody: r.text, reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 } })),
      }
      : {}),
  };
}

export const faqSchema = (faqs) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer },
  })),
});
