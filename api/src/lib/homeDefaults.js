// Defaults for the parts of the website that staff edit in the dashboard: the order and wording of the
// home page sections, the menus and the site-wide branding. Anything saved in the dashboard replaces these.

export const SECTION_TYPES = {
  clients: { label: 'Our clients (logos that scroll across)', fields: ['eyebrow', 'title'] },
  estimator: { label: 'Cost estimator (interactive, with a text panel)', fields: ['eyebrow', 'title', 'text'] },
  banner: { label: 'Banner (photo with a heading and button, to separate sections)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url', 'image'] },
  expertise: { label: 'Our expertise (row of icons on navy)', fields: ['title', 'count'] },
  aboutpanel: { label: 'About text, photo, vision, mission and values (three panels)', fields: ['eyebrow', 'title', 'button_label', 'button_url'] },
  services: { label: 'What we do (service cards in a row)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url', 'count'] },
  projects: { label: 'Featured projects (project cards)', fields: ['eyebrow', 'title', 'button_label', 'button_url', 'count'] },
  trust: { label: 'Trust strip (where we work)', fields: ['eyebrow', 'title', 'text'] },
  offer: { label: 'What we offer (dark service cards)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url', 'count'] },
  who: { label: 'Who we are (text, image and badge)', fields: ['eyebrow', 'title', 'button_label', 'button_url', 'badge'] },
  stats: { label: 'Figures strip', fields: [] },
  why: { label: 'Why choose us (cards)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url'] },
  industries: { label: 'Industries we serve (cards)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url', 'count'] },
  spotlight: { label: 'Signature projects (spec cards)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url', 'count'] },
  field: { label: 'Our projects in the field (dark panel with big image)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url'] },
  cta: { label: 'Call-to-action band', fields: ['title', 'text', 'button_label', 'button_url'] },
  map: { label: 'Where we work (dotted map and figures)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url'] },
  process: { label: 'Process steps', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url'] },
  values: { label: 'Vision, mission and values (dark band)', fields: ['eyebrow', 'title', 'text', 'button_label', 'button_url'] },
  testimonials: { label: 'Testimonials', fields: ['eyebrow', 'title', 'button_label', 'button_url', 'count'] },
  faq: { label: 'FAQs', fields: ['eyebrow', 'title', 'button_label', 'button_url', 'count'] },
  blog: { label: 'Latest blog posts', fields: ['eyebrow', 'title', 'button_label', 'button_url', 'count'] },
  contact: { label: 'Get in touch (photo and form)', fields: ['eyebrow', 'title', 'text'] },
};

const S = (type, fields = {}) => ({ id: type, type, enabled: true, eyebrow: '', title: '', text: '', button_label: '', button_url: '', count: 0, badge: '', image: '', ...fields });

export const HOME_SECTIONS = [
  // The first sections follow the approved layout. The expertise row, the three-panel about section, the map, the
  // "in the field" panel and the call-to-action band come from the uploaded designs and sit between them.
  S('services', { eyebrow: 'What we do', title: 'Comprehensive Construction Services', text: 'From first drawings to finishes, repairs and waterproofing, we deliver solutions tailored to your project and built to last.', button_label: 'All services', button_url: '/services', count: 5 }),
  S('stats'),
  S('expertise', { title: 'Our Expertise', count: 5 }),
  S('clients', { eyebrow: 'Our partners', title: 'Clients who have worked with Pawil' }),
  S('projects', { eyebrow: 'Our work', title: 'Featured Projects', button_label: 'View All Projects', button_url: '/projects', count: 4 }),
  S('aboutpanel', { eyebrow: 'About Pawil Ventures', title: 'We do not just build structures. We build spaces that last.', button_label: 'Learn more about us', button_url: '/about' }),
  S('banner', { eyebrow: 'Talk to us', title: 'Every good build starts with a conversation.', text: 'Tell us what you want to build, repair or protect. We visit the site, write the scope down and give you a clear quotation.', button_label: 'Talk to our team', button_url: '/contact', image: '' }),
  S('estimator', { eyebrow: 'Plan your budget', title: 'Estimate what your project could cost', text: 'Choose the building type, the floor area and the finish level to see an indicative range in Kenya shillings. It is a planning aid, not a quotation.' }),
  S('map', { eyebrow: 'Our reach', title: 'We build across Kenya', text: 'Our portfolio spans several counties, from Nairobi and Kajiado to Kiambu and Trans Nzoia.', button_label: 'Our locations', button_url: '/locations' }),
  S('field', { eyebrow: 'Our work on site', title: 'Our projects in the field', text: 'Every project is planned with the client, scoped in writing and inspected together at handover.', button_label: 'See our projects', button_url: '/projects' }),
  S('process', { eyebrow: 'Our process', title: 'A Proven Process. Exceptional Results.', text: 'We follow a clear process so every project is delivered with quality, transparency and efficiency.', button_label: 'Learn More About Our Process', button_url: '/why-choose-us' }),
  S('banner', { id: 'banner-2', eyebrow: 'Free site visit', title: 'Waterproofing problem? We will come and look.', text: 'Leaks, damp walls and failing roofs are cheaper to fix early. Book a visit and we will tell you what is needed.', button_label: 'Book a visit', button_url: '/book-a-visit', image: '' }),
  S('testimonials', { eyebrow: 'What our clients say', title: 'Trusted by Clients. Proven by Results.', button_label: 'More reviews', button_url: '/testimonials', count: 3 }),
  S('cta', { title: 'Planning a project?', text: 'Tell us what you want to build, repair or protect and we will arrange a free site visit.', button_label: 'Request a quote', button_url: '/get-a-quote' }),
  S('contact', { eyebrow: 'Get in touch', title: "Let's Build Something Great Together", text: 'Have a project in mind? Send a few details and we will reply with a reference number.' }),
  // Available but switched off by default. Turn them on in Dashboard > Home page.
  S('trust', { enabled: false, eyebrow: 'Where we work', title: 'Trusted for building, interiors and waterproofing across Kenya', text: 'Projects in Nairobi, Kitengela, Thika, Kitale and beyond.' }),
  S('offer', { enabled: false, eyebrow: 'What we offer', title: 'Professional services for every project', text: 'From first drawings to finishes, repairs and waterproofing, one team looks after the whole job.', button_label: 'See all services', button_url: '/services', count: 3 }),
  S('who', { enabled: false, eyebrow: 'Who we are', title: 'Construction and waterproofing experts in Kenya.', button_label: 'About us', button_url: '/about', badge: 'Construction and waterproofing company' }),
  S('why', { enabled: false, eyebrow: 'Why choose us', title: 'Why clients choose Pawil Ventures', button_label: 'Why choose us', button_url: '/why-choose-us' }),
  S('industries', { enabled: false, eyebrow: 'Industries we serve', title: 'Experience across property types', text: 'The clients and buildings in our portfolio.', button_label: 'All industries', button_url: '/industries', count: 3 }),
  S('spotlight', { enabled: false, eyebrow: 'Previous projects', title: 'Signature projects', text: 'A closer look at recent work and designs.', button_label: 'View all projects', button_url: '/projects', count: 4 }),
  S('values', { enabled: false, eyebrow: 'Vision, mission and values', title: 'Building with purpose', text: 'What we are working towards and how we go about it.', button_label: 'About us', button_url: '/about' }),
  S('faq', { enabled: false, eyebrow: 'FAQs', title: 'Questions we are often asked.', button_label: 'All FAQs', button_url: '/faq', count: 6 }),
  S('blog', { enabled: false, eyebrow: 'From the blog', title: 'Building Advice for Kenya', button_label: 'All articles', button_url: '/blog', count: 3 }),
];

export const NAVIGATION = {
  header: [
    { label: 'Home', to: '/', kind: 'link', children: [] },
    { label: 'About', to: '/about', kind: 'link', children: [] },
    { label: 'Services', to: '/services', kind: 'services', children: [] },
    { label: 'Why us', to: '/why-choose-us', kind: 'link', children: [] },
    { label: 'Industries', to: '/industries', kind: 'link', children: [] },
    { label: 'Projects', to: '/projects', kind: 'link', children: [] },
    {
      label: 'Resources', to: '', kind: 'menu',
      children: [
        { label: 'Blog', to: '/blog' }, { label: 'Downloads', to: '/downloads' }, { label: 'Testimonials', to: '/testimonials' }, { label: 'FAQs', to: '/faq' },
        { label: 'Cost estimator', to: '/cost-estimator' }, { label: 'Book a visit', to: '/book-a-visit' }, { label: 'Sitemap', to: '/sitemap' },
      ],
    },
    { label: 'Contact', to: '/contact', kind: 'link', children: [] },
  ],
  cta: { label: 'Get a Quote', to: '/get-a-quote' },
  footer: [
    { label: 'About', to: '/about' }, { label: 'Why choose us', to: '/why-choose-us' }, { label: 'Industries we serve', to: '/industries' },
    { label: 'Projects', to: '/projects' }, { label: 'Testimonials', to: '/testimonials' }, { label: 'Blog', to: '/blog' },
    { label: 'FAQs', to: '/faq' }, { label: 'Book a visit', to: '/book-a-visit' }, { label: 'Cost estimator', to: '/cost-estimator' },
  ],
};

export const BRANDING = {
  announcement: { enabled: false, text: '', link: '', label: '' },
  footerText: 'We strive with dedication and commitment to deliver projects of excellence, ensuring client satisfaction and lasting relationships built on trust.',
};

export const MAINTENANCE = { enabled: false, message: 'We are making improvements and will be back shortly. For urgent matters call or WhatsApp us.' };

// Pages whose banner (header photo) is chosen in Dashboard > Page banners. Service, location, project and post
// pages use their own image, and CMS pages use the hero image on the page record.
export const BANNER_PAGES = [
  ['/services', 'Services list', 'Our services'], ['/locations', 'Service areas', 'Service areas'], ['/projects', 'Projects list', 'Our work'],
  ['/blog', 'Blog list', 'Blog'], ['/contact', 'Contact', 'Contact'], ['/get-a-quote', 'Get a quote', 'Free quote'],
  ['/book-a-visit', 'Book a visit', 'Site visits'], ['/cost-estimator', 'Cost estimator', 'Plan your budget'],
  ['/company-profile', 'Company profile', 'Company'], ['/faq', 'FAQs', 'Questions'], ['/team', 'Team', 'Our people'], ['/sitemap', 'Sitemap', ''],
];
