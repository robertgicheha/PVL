// Home page, section pages, industries and the small card blocks. Everything here is editable in the dashboard.
// Wording is built from Pawil's existing website copy and portfolio and is a DRAFT for the client to confirm.
// `img(slug)` resolves to a real project image from the WordPress migration.

export const makePages = (img) => [
  {
    slug: 'home',
    title: 'Building spaces that last.',
    eyebrow: 'Construction and waterproofing in Kenya',
    excerpt: 'Pawil Ventures is a full-service construction company delivering building, interiors, renovation and waterproofing in Nairobi, Kitengela and beyond, from first idea to handover.',
    hero_image: '/brand/hero-1280.webp', hero_image_alt: 'Design visual of a modern home at Kijani Ridge, Tatu City, with landscaped gardens',
    cta_label: 'Get a free quote', cta_url: '/get-a-quote',
    body: '<p>Pawil Ventures Limited is a trusted construction and waterproofing company in Kenya. We deliver innovative, reliable and cost-effective solutions tailored to each client, combining technical expertise, quality workmanship and timely delivery.</p>',
    seo_title: 'Construction & Waterproofing in Kenya | Pawil Ventures',
    seo_description: 'Building, renovation, interior design and waterproofing in Nairobi, Kitengela and beyond. View projects and request a quote from Pawil Ventures.',
  },
  {
    slug: 'why-choose-us',
    title: 'Why choose Pawil Ventures',
    eyebrow: 'Why choose us',
    excerpt: 'A construction partner that puts the scope in writing, keeps you informed and stands behind the finished work.',
    hero_image: img('kijani-ridge'), hero_image_alt: 'Kijani Ridge, Tatu City project visual',
    cta_label: 'Get a free quote', cta_url: '/get-a-quote',
    body: '<h2>What working with us looks like</h2><p>Every project begins with a visit to the site and a written scope, so you know what is included before work starts. After that, one team manages the programme, the trades and the communication, and we inspect the finished work with you at handover.</p><p>The points above are the commitments we hold ourselves to. Ask any question about them in your quote request.</p>',
    seo_title: 'Why Choose Pawil Ventures | Construction Kenya',
    seo_description: 'Written scope, one accountable team, waterproofing expertise and clear communication. See why clients choose Pawil Ventures.',
  },
  {
    slug: 'industries',
    title: 'Industries we serve',
    eyebrow: 'Industries',
    excerpt: 'Homes, shops, warehouses, farms and developments: the clients and property types in our portfolio.',
    hero_image: img('godown-renovations'), hero_image_alt: 'Godown renovation for Kell Chemicals in Thika',
    cta_label: 'Discuss your project', cta_url: '/contact',
    body: '', seo_title: 'Industries We Serve | Pawil Ventures',
    seo_description: 'Residential, commercial and retail, industrial, land development and property owners: construction and waterproofing from Pawil Ventures.',
  },
  {
    slug: 'testimonials',
    title: 'What our clients say',
    eyebrow: 'Testimonials',
    excerpt: 'Reviews our clients have published on Google.',
    hero_image: null, hero_image_alt: null, cta_label: 'Get a free quote', cta_url: '/get-a-quote',
    body: '', seo_title: 'Client Testimonials | Pawil Ventures',
    seo_description: 'Read Google reviews from clients of Pawil Ventures, a construction and waterproofing company in Kenya.',
  },
];

export const makeIndustries = (img) => [
  { slug: 'residential', title: 'Residential', icon: 'home', image: img('four-bedroom-maisonette-milimani'),
    excerpt: 'Maisonettes, bungalows, flats and family homes, from design to handover.',
    body: '<p><strong>We build and renovate homes for families, landlords and developers.</strong></p><h2>Work in our portfolio</h2><p>Our residential portfolio includes a four-bedroom maisonette in Milimani, Kitengela, a residential flat on Deliverance Road, a four-bedroom residence at Thika Greens Estate and a three-bedroom bungalow in Naivasha.</p><h2>How we help</h2><p>We agree the scope in writing, coordinate the trades and inspect the finished work with you. We also handle interior finishes and waterproofing so a home stays dry as well as handsome.</p><p>See <a href="/services/building-contractor">building contracting</a> and <a href="/services/interior-design">interior design</a>.</p>' },
  { slug: 'commercial-retail', title: 'Commercial and retail', icon: 'building', image: img('retail-shop-renovation'),
    excerpt: 'Shop fit-outs, refurbishments and commercial interiors for businesses.',
    body: '<p><strong>We fit out and refurbish shops and commercial space with the minimum of disruption.</strong></p><h2>Work in our portfolio</h2><p>Our work includes retail shop renovation at Hazina Trade Centre in Nairobi and a lifestyle shop fit-out concept.</p><h2>How we help</h2><p>Shopping centres have landlord rules on working hours, deliveries and finishes. We ask for these early so the programme fits them, and we agree the scope in writing before work begins.</p><p>See <a href="/services/renovations-alterations">renovations and alterations</a>.</p>' },
  { slug: 'industrial-warehousing', title: 'Industrial and warehousing', icon: 'pencil', image: img('godown-renovations'),
    excerpt: 'Godown renovations, repairs and protective works for industrial premises.',
    body: '<p><strong>We repair and renovate godowns and industrial buildings so operations can carry on.</strong></p><h2>Work in our portfolio</h2><p>We carried out godown renovations for Kell Chemicals in Thika.</p><h2>How we help</h2><p>Industrial sites need a clear plan for safety, access and downtime. We assess the building, agree the scope and phase the work around your operations. Roofs, floors and walls can also be protected against water.</p><p>See <a href="/services/civil-engineering">civil engineering</a> and <a href="/services/waterproofing">waterproofing</a>.</p>' },
  { slug: 'land-real-estate', title: 'Land and real estate development', icon: 'map', image: img('proposed-construction-of-farm-house'),
    excerpt: 'Farm houses, plots and planned developments, from site assessment to construction.',
    body: '<p><strong>We help land owners and developers turn plots into buildings.</strong></p><h2>Work in our portfolio</h2><p>Our portfolio includes a proposed modern farm house in Trans Nzoia, Kitale and residential designs at Kijani Ridge in Tatu City.</p><h2>How we help</h2><p>We start with the plot: access, soil, water and drainage. Then we plan the design, approvals and construction so you know the cost and sequence before you commit.</p><p>See <a href="/services/land-development">land development</a>.</p>' },
  { slug: 'property-owners', title: 'Property owners and landlords', icon: 'shield', image: img('basement-waterproofing'),
    excerpt: 'Leaks, damp and ageing buildings: assessment, repair and waterproofing.',
    body: '<p><strong>We fix and protect buildings so they last longer and cost less to keep.</strong></p><h2>Work in our portfolio</h2><p>Our work includes basement waterproofing at Muumbi House in Kasarani and roof and gutter waterproofing.</p><h2>How we help</h2><p>We find the source of the leak before we recommend a repair, and describe the method and materials in the quote.</p><p>See <a href="/services/waterproofing">waterproofing</a>.</p>' },
];

const b = (group_key, title, text, extra = {}) => ({ group_key, title, text, ...extra });
export const highlights = [
  b('why', 'One accountable team', 'Building, civil works, interiors and waterproofing coordinated by one company, from design to handover.', { icon: 'building' }),
  b('why', 'Written scope first', 'We visit the site and agree what is included in writing before work starts.', { icon: 'check' }),
  b('why', 'Waterproofing expertise', 'Assessment, design and application for roofs, walls, basements, foundations and pools.', { icon: 'shield', link: '/services/waterproofing' }),
  b('why', 'Clear communication', 'Every enquiry gets a reference number and a named follow-up, by phone, email or WhatsApp.', { icon: 'phone' }),
  b('why', 'Based locally', 'Our office is on Namanga Road, Kitengela, and our portfolio covers Nairobi and several counties.', { icon: 'pin', link: '/locations' }),
  b('why', 'A portfolio you can inspect', 'Browse real projects and designs, with locations and project stages shown only where confirmed.', { icon: 'star', link: '/projects' }),

  b('process', 'Enquire', 'Send a quote request, message us on WhatsApp or book a site visit.'),
  b('process', 'Visit and scope', 'We see the site, listen to your needs and agree the scope.'),
  b('process', 'Plan and price', 'You receive a written scope and quotation to approve.'),
  b('process', 'Build', 'We carry out the work and keep you informed.'),
  b('process', 'Hand over', 'We inspect the finished work together.'),

  b('values', 'Our vision', 'To be the first choice for construction and waterproofing in Kenya.', { icon: 'star' }),
  b('values', 'Our mission', 'To deliver innovative, reliable and cost-effective solutions that combine technical expertise, quality workmanship and timely delivery.', { icon: 'pencil' }),
  b('values', 'Our values', 'Dedication, commitment to excellence, client satisfaction and lasting relationships built on trust.', { icon: 'shield' }),

  b('expertise', 'Residential building', 'Homes, maisonettes and flats designed for comfort and built to last.', { icon: 'home' }),
  b('expertise', 'Commercial and retail', 'Shops, offices and fit-outs that work for business.', { icon: 'building' }),
  b('expertise', 'Waterproofing', 'Roofs, walls, basements and wet areas protected against water.', { icon: 'shield' }),
  b('expertise', 'Renovation', 'Repairs, alterations and upgrades to existing buildings.', { icon: 'pencil' }),
  b('expertise', 'Project management', 'Planning, cost control and coordination from start to handover.', { icon: 'calendar' }),

  b('hero_stats', 'Projects completed', '', { value: '{projects}', icon: 'building' }),
  b('hero_stats', 'Clients served', '', { value: '', icon: 'users' }),
  b('hero_stats', 'Counties with projects', '', { value: '{counties}', icon: 'map' }),
  b('hero_stats', 'Population impacted', '', { value: '50K', icon: 'globe' }),

  b('about', 'Building, civil and interior work under one roof'),
  b('about', 'Waterproofing assessment and repair'),
  b('about', 'Written scope before work starts'),
];
