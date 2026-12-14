// One description per editable content type. The API validates against it and the
// dashboard builds its list and edit screens from it, so a new field is added here only.

const status = { name: 'status', label: 'Status', type: 'select', options: ['draft', 'published'], required: true };
const slug = { name: 'slug', label: 'URL slug', type: 'slug', max: 190, help: 'Leave blank to create it from the title.' };
const order = { name: 'sort_order', label: 'Sort order', type: 'number' };
const seo = [
  { name: 'seo_title', label: 'SEO title', type: 'text', max: 60, help: 'Up to 60 characters.' },
  { name: 'seo_description', label: 'SEO description', type: 'textarea', max: 155, help: 'Up to 155 characters.' },
];
const picture = [
  { name: 'image', label: 'Main image', type: 'image', max: 300 },
  { name: 'image_alt', label: 'Image description (alt text)', type: 'text', max: 300, help: 'Required whenever there is an image.' },
];
const heroPic = [{ name: 'hero_image', label: 'Banner image (page header)', type: 'image', max: 300, help: 'Optional. The photo behind the page title. If empty, the main image is used.' },
  { name: 'hero_image_alt', label: 'Banner image description (alt text)', type: 'text', max: 300 }];
const text = (name, label, max = 190, extra = {}) => ({ name, label, type: 'text', max, ...extra });
const area = (name, label, max = 4000, extra = {}) => ({ name, label, type: 'textarea', max, ...extra });
const iconField = { name: 'icon', label: 'Icon', type: 'select', options: ['building', 'home', 'shield', 'pencil', 'pin', 'map', 'calendar', 'calculator', 'star', 'check', 'phone', 'download', 'users', 'globe'],
  help: 'Shown on cards.' };
const rich = { name: 'body', label: 'Content', type: 'richtext', max: 200000 };
const title = text('title', 'Title', 190, { required: true });
const excerpt = area('excerpt', 'Summary', 400);
const publishAt = { name: 'publish_at', label: 'Publish date and time', type: 'datetime', help: 'A future time schedules it. Blank publishes now.' };

// Search and sharing fields of pages and articles, shown in the side column of the editor.
const deepSeo = [
  text('focus_keyword', 'Focus keyword', 120, { help: 'The words you want this to be found for.' }),
  text('canonical_url', 'Canonical address', 300, { help: 'Only if this content is first published elsewhere. Start with https:// or /' }),
  { name: 'og_image', label: 'Sharing image (WhatsApp, Facebook)', type: 'image', max: 300, help: 'Optional. The featured image is used when empty.' },
  { name: 'noindex', label: 'Hide from search engines', type: 'boolean' },
];
const author = { name: 'author_id', label: 'Author', type: 'relation', source: 'team', valueKey: 'id', labelKey: 'name' };

export const resources = {
  posts: {
    label: 'Blog posts', titleField: 'title', roles: ['editor'], seoChecklist: true,
    columns: ['title', 'category', 'status', 'publish_at'], orderBy: 'publish_at DESC, id DESC',
    fields: [{ ...title, max: 250 }, slug, excerpt, rich, ...picture, text('category', 'Category', 100),
      text('tags', 'Tags (comma separated)', 400),
      { name: 'author_id', label: 'Author', type: 'relation', source: 'team', valueKey: 'id', labelKey: 'name' },
      { name: 'service_slug', label: 'Linked service page', type: 'relation', source: 'services', valueKey: 'slug', labelKey: 'title' },
      status, publishAt, ...seo, ...deepSeo],
  },
  services: {
    label: 'Service pages', titleField: 'title', roles: ['editor'], seoChecklist: true,
    columns: ['title', 'sort_order', 'status'], orderBy: 'sort_order, title',
    fields: [title, slug, excerpt, rich, ...picture, ...heroPic,
      { name: 'faqs', label: 'Page FAQs', type: 'faqs' }, order, status, ...seo],
  },
  locations: {
    label: 'Location pages', titleField: 'title', roles: ['editor'], seoChecklist: true,
    columns: ['title', 'county', 'status'], orderBy: 'sort_order, title',
    fields: [title, slug, text('county', 'County (matches projects)', 80), excerpt, rich, ...picture, ...heroPic, order, status, ...seo],
  },
  pages: {
    label: 'Pages', titleField: 'title', roles: ['editor'],
    columns: ['title', 'slug', 'status'], orderBy: 'title',
    fields: [title, slug, text('eyebrow', 'Small heading above the title', 120),
      area('excerpt', 'Intro text under the title', 400), rich,
      { name: 'hero_image', label: 'Hero image', type: 'image', max: 300, help: 'Optional. Shown beside the title.' },
      text('hero_image_alt', 'Hero image description (alt text)', 300, { help: 'Required when a hero image is set.' }),
      text('cta_label', 'Hero button text', 60), text('cta_url', 'Hero button link (a path such as /get-a-quote)', 300, { path: true }),
      author, text('tags', 'Tags (comma separated)', 400), status, publishAt, ...seo, ...deepSeo],
  },
  industries: {
    label: 'Industries we serve', titleField: 'title', roles: ['editor'], seoChecklist: true,
    columns: ['title', 'sort_order', 'status'], orderBy: 'sort_order, title',
    fields: [title, slug, excerpt, rich, ...picture, ...heroPic, iconField, order, status, ...seo],
  },
  highlights: {
    label: 'Cards and blocks', titleField: 'title', roles: ['editor'],
    columns: ['title', 'group_key', 'sort_order', 'status'], orderBy: 'group_key, sort_order, id',
    fields: [{ name: 'group_key', label: 'Where it appears', type: 'select', required: true,
      options: ['why', 'process', 'values', 'about', 'stats', 'expertise', 'hero_stats'],
      help: 'why = Why choose us cards. process = how we work steps. values = vision, mission and values. about = tick list in the About section. stats = headline figures (when any are published they replace the automatic figures). expertise = the icon row on the home page. hero_stats = the four counters on the home page hero (use {projects} or {counties} in Figure to show the live number, or type your own such as 120+).' },
    text('title', 'Title', 190, { required: true }), area('text', 'Text', 600),
    text('value', 'Figure (for stats, such as 16 or 24/7)', 40), iconField,
    text('link', 'Link (optional path such as /services)', 300, { path: true }), order, status],
  },
  projects: {
    label: 'Projects and case studies', titleField: 'title', roles: ['editor'], rootSlug: true,
    columns: ['title', 'location', 'category', 'project_status', 'status'], orderBy: 'publish_at DESC, id DESC',
    fields: [{ ...title, max: 250 }, { ...slug, help: 'The page address: pawilventures.com/your-slug. Leave blank to create it from the title.' }, excerpt,
      { ...rich, label: 'Description' },
      { name: 'extra_info', label: 'Additional information', type: 'richtext', max: 100000, help: 'Specifications, materials, challenges solved, anything else worth telling.' },
      ...picture,
      { name: 'gallery', label: 'Photos', type: 'gallery', help: 'The main image comes first in the photo gallery at the top of the page; these follow it.' },
      { name: 'video', label: 'Video (plays by itself on the page)', type: 'file', max: 300, help: 'Upload any video: it is converted to WebM, with an MP4 copy for older iPhones. Shown beside the video title and text.' },
      text('video_title', 'Video title', 160, { help: 'Such as: Step into the reception.' }),
      area('video_text', 'Video text', 2000),
      { name: 'layout_image', label: 'Layout picture (beside the project summary)', type: 'image', max: 300, help: 'Optional. A 3D floor plan or layout render. The 3D picture from the plan, or the main image, is used when empty.' },
      text('layout_image_alt', 'Layout picture description (alt text)', 300),
      { name: 'plan', label: 'Project plan, 3D view and animation', type: 'plan' },
      { name: 'documents', label: 'Documents (drawings, BOQs, reports)', type: 'files', help: 'PDFs and office files visitors can read and download.' },
      text('category', 'Service category', 100), text('county', 'County', 80),
      text('location', 'Location (town or estate)', 160, { help: 'Such as Milimani, Kitengela. Projects are grouped by this on the projects page.' }),
      text('client_public', 'Client (shown on the website)', 160, { help: 'Leave blank to keep the client private.' }),
      text('client_type', 'Client type', 100), text('year', 'Year', 20), text('size_area', 'Size (such as 120 m² or 4 bedrooms)', 100, { help: 'Filled in automatically from length × width when both are set below.' }),
      { name: 'length_m', label: 'Length (m)', type: 'decimal', min: 0, max: 100000, help: 'With width, the floor area is worked out and shown as the size.' },
      { name: 'width_m', label: 'Width (m)', type: 'decimal', min: 0, max: 100000 },
      text('value_band', 'Value band', 100), text('duration', 'Duration', 100), area('scope', 'Scope'), area('outcome', 'Outcome'),
      { name: 'project_status', label: 'Project stage', type: 'select', options: ['unconfirmed', 'proposed', 'ongoing', 'completed'], required: true,
        help: 'Unconfirmed shows no stage on the website.' },
      text('client_name', 'Client name (private)', 120),
      { name: 'client_phone', label: 'Client WhatsApp (private)', type: 'phone', help: 'If the project is completed, one Google review request is sent to this number.' },
      { name: 'featured', label: 'Feature on home page', type: 'boolean' }, status, publishAt, ...seo,
      text('focus_keyword', 'Focus keyword', 120, { help: 'The words you want this to be found for.' }),
      { name: 'og_image', label: 'Sharing image (WhatsApp, Facebook)', type: 'image', max: 300, help: 'Optional. The main image is used when empty.' },
      { name: 'noindex', label: 'Hide from search engines', type: 'boolean' }],
  },
  downloads: {
    label: 'Downloads', titleField: 'title', roles: ['editor'],
    columns: ['title', 'category', 'download_count', 'status'], orderBy: 'sort_order, id DESC',
    fields: [{ ...title, max: 250 }, slug, area('excerpt', 'Short description', 400),
      { name: 'file', label: 'Document (PDF)', type: 'file', max: 300, required: true, help: 'Visitors can read it on the website, download it and share it.' },
      { name: 'cover', label: 'Cover picture', type: 'image', max: 300, help: 'Optional. The first page of the PDF is used when empty.' },
      text('cover_alt', 'Cover description (alt text)', 300),
      { ...rich, label: 'About this document', max: 40000 }, text('category', 'Category (such as Company, Brochures, Guides)', 100),
      order, status, publishAt, ...seo],
  },
  // Comments left on blog posts. They show on the website once the status is "published" (approved).
  comments: {
    label: 'Blog comments', titleField: 'name', roles: ['editor'],
    columns: ['name', 'body', 'status'], orderBy: 'id DESC',
    fields: [
      { name: 'post_id', label: 'Blog post', type: 'relation', source: 'posts', valueKey: 'id', labelKey: 'title', required: true },
      text('name', 'Name', 120, { required: true }), text('email', 'Email (never shown on the website)', 190),
      area('body', 'Comment', 3000, { required: true }),
      { ...status, label: 'Status (published = approved and shown on the website)' },
    ],
  },
  faqs: {
    label: 'FAQs', titleField: 'question', roles: ['editor'],
    columns: ['question', 'service_slug', 'status'], orderBy: 'sort_order, id',
    fields: [text('question', 'Question', 300, { required: true }), area('answer', 'Answer', 4000, { required: true }),
      { name: 'service_slug', label: 'Related service', type: 'relation', source: 'services', valueKey: 'slug', labelKey: 'title' },
      order, status],
  },
  testimonials: {
    label: 'Testimonials', titleField: 'name', roles: ['editor'],
    columns: ['name', 'source', 'status'], orderBy: 'sort_order, id',
    fields: [text('name', 'Name', 120, { required: true }), area('quote', 'Review text', 4000, { required: true }),
      text('source', 'Source', 60), text('source_url', 'Source link', 300),
      { name: 'rating', label: 'Star rating given (1 to 5, 0 = not recorded)', type: 'number', min: 0, max: 5, help: 'Enter the stars the reviewer gave on Google. Star ratings are added to the website data for search engines only for reviews that have one.' }, order, status],
  },
  clients: {
    label: 'Clients (logo carousel)', titleField: 'name', roles: ['editor'],
    columns: ['name', 'sort_order', 'status'], orderBy: 'sort_order, id',
    fields: [text('name', 'Client name', 190, { required: true }),
      { name: 'image', label: 'Logo', type: 'image', max: 300, help: 'A logo on a transparent or white background works best. It scrolls across the home page in the clients carousel.' },
      text('url', 'Client website (optional)', 300), order, status],
  },
  certifications: {
    label: 'Certifications', titleField: 'name', roles: ['editor'],
    columns: ['name', 'issuer', 'status'], orderBy: 'sort_order, id',
    fields: [text('name', 'Name', 190, { required: true }), text('issuer', 'Issued by'),
      text('reference', 'Registration number', 120), { name: 'image', label: 'Logo', type: 'image', max: 300 }, order, status],
  },
  team: {
    label: 'Team and authors', titleField: 'name', roles: ['editor'],
    columns: ['name', 'role', 'status'], orderBy: 'sort_order, name',
    fields: [text('name', 'Name', 190, { required: true }), slug, text('role', 'Role and credentials'),
      area('bio', 'Bio'), { name: 'photo', label: 'Photo', type: 'image', max: 300 }, order, status],
  },
  templates: {
    label: 'Email and WhatsApp templates', group: 'marketing', titleField: 'name', roles: ['editor', 'sales'],
    columns: ['name', 'channel', 'subject'], orderBy: 'name',
    fields: [text('name', 'Template name', 150, { required: true }),
      { name: 'channel', label: 'Channel', type: 'select', options: ['email', 'whatsapp'], required: true },
      text('subject', 'Email subject', 250), text('preheader', 'Preview text', 250),
      { name: 'header_image', label: 'Header image', type: 'image', max: 300 }, rich,
      text('cta_label', 'Button text', 60), text('cta_url', 'Button link', 300),
      area('wa_text', 'WhatsApp message (use {{first_name}})', 4000)],
  },
  redirects: {
    label: '301 redirects', titleField: 'from_path', roles: ['editor'],
    columns: ['from_path', 'to_path'], orderBy: 'from_path',
    fields: [text('from_path', 'Old path (starts with /)', 190, { required: true, path: true }),
      text('to_path', 'New path (starts with /)', 300, { required: true, path: true })],
  },
};
