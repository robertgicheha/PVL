// Location pages, legal drafts, FAQs, existing Google reviews and default settings.
// Location pages only cite projects that appear in Pawil's own portfolio.

const location = (slug, title, county, intro, work, local, excerpt) => ({
  slug, title, county, excerpt,
  seo_title: `${title} | Pawil Ventures`.slice(0, 60),
  seo_description: excerpt.slice(0, 155),
  body: `<p><strong>${intro}</strong></p><h2>Our work in the area</h2><p>${work}</p><h2>Planning a project here</h2><p>${local}</p><h2>Services available</h2><p>We offer <a href="/services/building-contractor">building contracting</a>, <a href="/services/renovations-alterations">renovations and alterations</a>, <a href="/services/waterproofing">waterproofing</a>, <a href="/services/interior-design">interior design</a>, <a href="/services/construction-management">construction management</a>, <a href="/services/civil-engineering">civil engineering</a> and <a href="/services/land-development">land development</a>.</p><h2>Next step</h2><p><a href="/book-a-visit">Book a site visit</a> or <a href="/get-a-quote">request a quote</a>. Tell us your plot or building location, what you want to achieve and your preferred timeline. Photos and drawings help us prepare.</p>`,
});

export const locations = [
  location('nairobi', 'Construction Company in Nairobi', 'Nairobi',
    'Pawil Ventures provides construction, fit-out, renovation and waterproofing services in Nairobi, from the CBD to Kasarani.',
    'Our Nairobi portfolio includes retail refurbishment and shop fit-out concepts at Hazina Trade Centre in the CBD, and basement waterproofing works at Muumbi House in Kasarani. See the project pages for details.',
    'City projects often involve tight access, shared buildings and landlord rules on working hours and deliveries. Raise these early so the programme reflects them. Approvals for building works are handled through the county government, with National Construction Authority requirements applying to construction projects.',
    'Shop fit-outs, renovations, waterproofing and building works in Nairobi. Book a site visit with Pawil Ventures.'),
  location('kitengela', 'Construction Company in Kitengela', 'Kajiado',
    'Pawil Ventures is based at Janla Building on Namanga Road, Kitengela, and serves Kitengela and the wider Kajiado County.',
    'Our portfolio includes a four-bedroom maisonette in Milimani, Kitengela, a residential flat on Deliverance Road, and a proposed three-bedroom bungalow in Bilsil, Kajiado County.',
    'Soil conditions vary across the area and expansive black cotton soil occurs in places, so foundation design should follow an assessment of the actual plot. Plan water supply, storage and drainage at the design stage.',
    'Homes, flats and waterproofing in Kitengela and Kajiado from a locally based contractor on Namanga Road.'),
  location('thika', 'Construction Company in Thika', 'Kiambu',
    'Pawil Ventures undertakes residential and industrial work in Thika and nearby parts of Kiambu County.',
    'Our portfolio includes godown renovations for Kell Chemicals in Thika, a four-bedroom residence at Thika Greens Estate, Maisha Heights in Thika, and Kijani Ridge in Tatu City.',
    'Gated estates and planned developments often have their own design guidelines and site rules in addition to county approvals. Share these with us before design or pricing begins.',
    'Residential building and industrial renovation in Thika, Tatu City and Kiambu County by Pawil Ventures.'),
  location('kitale', 'Construction Company in Kitale', 'Trans Nzoia',
    'Pawil Ventures supports residential and farm development projects in Kitale and Trans Nzoia County.',
    'Our portfolio includes a proposed modern farm house development in Trans Nzoia, Kitale.',
    'For rural and farm plots, consider access for material deliveries during the rains, water and power availability, and site drainage. A site visit and a clear supervision plan are especially important for projects far from the main towns.',
    'Farm house and residential construction planning in Kitale and Trans Nzoia with Pawil Ventures.'),
];

export const pages = [
  {
    slug: 'about',
    title: 'About Pawil Ventures',
    excerpt: 'A construction and waterproofing company delivering innovative, reliable and cost-effective solutions.',
    seo_title: 'About Pawil Ventures | Construction Company Kenya',
    seo_description: 'Pawil Ventures Limited is a construction and waterproofing company in Kenya, based on Namanga Road, Kitengela.',
    body: '<p><strong>Pawil Ventures Limited is a construction and waterproofing company in Kenya, based in Kitengela and working in Nairobi and beyond.</strong></p><p>We deliver innovative, reliable and cost-effective solutions tailored to the needs of our clients. We combine technical expertise, quality workmanship and timely delivery so that projects meet high standards and create lasting value for clients and communities.</p><h2>Our commitment</h2><p>We strive with dedication and commitment to deliver projects of excellence, ensuring client satisfaction and building lasting relationships through trust.</p><h2>What we do</h2><p>Our services cover building contracting, civil engineering, construction management, interior design, land development, renovations and alterations, and waterproofing.</p><h2>How we like to work</h2><ul><li>Understand your goals, budget and timeline before proposing a solution</li><li>Put the scope in writing</li><li>Communicate progress and changes clearly</li><li>Review the finished work with you before handover</li></ul>',
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    excerpt: 'How Pawil Ventures Limited handles personal data.',
    seo_title: 'Privacy Policy | Pawil Ventures',
    seo_description: 'How Pawil Ventures Limited collects, uses and protects personal data under the Kenya Data Protection Act, 2019.',
    body: '<p><em>Draft for legal review before launch.</em></p><p>Pawil Ventures Limited, Janla Building, Namanga Road, Kitengela, is the data controller for this website. We process personal data in line with the Kenya Data Protection Act, 2019.</p><h2>What we collect</h2><ul><li>Enquiry, quote, booking and estimate details: name, phone, email, project information, location and any file you upload</li><li>Newsletter email address, confirmed by double opt-in</li><li>The page, referral source, campaign tags and device type linked to an enquiry or contact click</li><li>Your IP address and browser details for security and spam protection</li><li>Your cookie choices, kept as a consent record</li><li>For completed projects, a client phone number used to send one request for a review</li></ul><h2>Why we use it</h2><p>To answer your enquiry, prepare quotations, arrange and remind you of appointments, deliver services, send newsletters you asked for, request a review after a project, keep the website secure, and meet legal obligations. The lawful bases are your consent, steps needed to enter into or perform a contract, legal obligation and our legitimate interest in security.</p><h2>Cookies</h2><p>Necessary cookies and storage run the site and remember your choice. Analytics, marketing and live-chat tools load only if you allow their category. You can change your choice at any time using the Cookie settings link in the footer.</p><h2>Who processes data for us</h2><p>Depending on the features in use: our hosting provider, Cloudflare (security), Google (analytics and maps), our email, WhatsApp and SMS providers, our newsletter provider (Mailchimp or Brevo) and our live-chat provider. Some process data outside Kenya, subject to appropriate safeguards.</p><h2>Retention and security</h2><p>We keep data only as long as needed for these purposes and legal requirements. Access is limited by role, administrator accounts require two-factor authentication, and database backups are encrypted and kept for 30 days.</p><h2>Your rights</h2><p>You may ask to be informed, to access, correct or delete your data, to object to or restrict processing, to data portability, and to withdraw consent. Email <a href="mailto:info@pawilventures.com">info@pawilventures.com</a>. You may also complain to the Office of the Data Protection Commissioner.</p>',
  },
  {
    slug: 'terms-and-conditions',
    title: 'Terms of Use',
    excerpt: 'Terms for using this website.',
    seo_title: 'Terms of Use | Pawil Ventures',
    seo_description: 'The terms that apply to your use of the Pawil Ventures website, forms and cost estimator.',
    body: '<p><em>Draft for legal review before launch.</em></p><h2>Information on this site</h2><p>Content is general information and is not engineering, legal or financial advice for a particular project. Design visualisations and projects marked as proposed show intentions and are not completed works.</p><h2>Estimates and quotations</h2><p>The cost estimator gives an indicative budget range only. It is not a quotation or an offer. Work is governed by a written quotation or contract agreed with Pawil Ventures Limited.</p><h2>Bookings</h2><p>A requested site visit or consultation is not confirmed until we confirm it.</p><h2>Acceptable use</h2><p>Do not misuse forms, attempt to gain unauthorised access, or upload harmful files.</p><h2>Intellectual property</h2><p>Text, images and designs belong to Pawil Ventures Limited or their owners and may not be reused without permission.</p><h2>Law</h2><p>These terms are governed by the laws of Kenya.</p>',
  },
];

export const faqs = [
  { question: 'Which services does Pawil Ventures offer?', answer: 'Building contracting, civil engineering, construction management, interior design, land development, renovations and alterations, and waterproofing.' },
  { question: 'Where are you located?', answer: 'Janla Building, Namanga Road, Kitengela, Kenya.' },
  { question: 'What are your office hours?', answer: 'Monday to Friday, 8:00 AM to 5:00 PM. Outside those hours, send a WhatsApp message or request a callback.' },
  { question: 'How do I request a quote?', answer: 'Complete the Get a Quote form. You can attach drawings or photos as a PDF, JPG or PNG.' },
  { question: 'Can I book a site visit online?', answer: 'Yes. Choose an available time on the Book a Visit page. The visit is confirmed once our team accepts it.' },
  { question: 'Is the cost estimator a quotation?', answer: 'No. It gives an indicative range to help you plan. A quotation follows a review of your actual scope.' },
];

// Google reviews already published on the current pawilventures.com home page.
export const testimonials = [
  { name: 'deltaflog mumbi', quote: 'I recently hired Pawil Ventures Limited for a major renovation project, and I couldn\'t be happier with the results! From the initial consultation to the final walk-through, the team was professional, knowledgeable, and incredibly responsive.' },
  { name: 'Paul KKamande', quote: 'Pawil Ventures is a top-notch design and build company in Kenya! They exceeded our expectations with their professionalism, attention to detail, and commitment to delivering quality work.' },
  { name: 'Grace Muiruri', quote: 'I highly recommend Pawil Ventures for their exceptional services and unmatched professionalism. From start to finish, their team demonstrated outstanding expertise, reliability, and attention to detail.' },
  { name: 'wah Maggie', quote: 'Excellent experience from start to finish, thanks so much Pawil Ventures Limited, I will choose the company any other day for my construction.' },
  { name: 'Leonard Sila', quote: 'Very reliable and professional.' },
  { name: 'betty munyoki', quote: 'Professionalism at its best in whatever they do.' },
];

export const settings = {
  site: {
    phone: '+254 708 292674',
    whatsapp: '254708292674', // confirm this number is on WhatsApp Business
    email: 'info@pawilventures.com',
    address: 'Janla Building, Namanga Road, Kitengela, Kenya',
    hours: 'Monday – Friday: 8:00 AM – 5:00 PM',
    mapQuery: 'Janla Building, Namanga Road, Kitengela, Kenya',
    socials: {
      Facebook: 'https://www.facebook.com/Pawilventures',
      LinkedIn: 'https://ke.linkedin.com/company/pawil-ventures-ltd',
      YouTube: 'https://youtube.com/@pawilventureske',
      Instagram: 'https://www.instagram.com/pawilventuresltd/',
      TikTok: 'https://www.tiktok.com/@pawilventures',
      X: 'https://x.com/pawilventures',
    },
    gtmId: '', tawkId: '', crispId: '', captchaProvider: 'turnstile', turnstileSiteKey: '', recaptchaSiteKey: '',
    googleReviewUrl: '', googleBusinessUrl: '', whatsappChannelUrl: '',
  },
  security: { maxAttempts: 5, lockMinutes: 15, sessionDays: 7 },
  // SAMPLE PLACEHOLDER RATES, not Pawil's prices. With approved:false the estimator
  // is hidden in production until Pawil confirms real figures in Dashboard > Settings.
  estimator: {
    enabled: true,
    approved: false,
    spreadPercent: 12,
    perSquareMetre: { Standard: 35000, 'Mid-range': 50000, Premium: 75000 },
    typeFactor: { Bungalow: 1, Maisonette: 1.08, Apartments: 1.12, 'Commercial building': 1.2 },
  },
};
