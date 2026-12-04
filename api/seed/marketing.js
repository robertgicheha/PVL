// Starter email and WhatsApp templates and two automations (both start switched OFF).
// Wording is a draft for Pawil to adjust. No prices or offers are invented.

export const templates = [
  {
    name: 'Newsletter: company update', channel: 'email',
    subject: 'News from Pawil Ventures', preheader: 'Projects, building advice and what we are working on.',
    body: '<p>Hello {{first_name}},</p><p>Here is what we have been working on at Pawil Ventures.</p><h2>Latest project</h2><p>Write a short summary of a recent project here.</p><h2>Building tip</h2><p>Share one practical tip for homeowners or businesses.</p><p>If you are planning a project, reply to this email or request a quote and we will arrange a site visit.</p>',
    cta_label: 'Request a quote', cta_url: '/get-a-quote',
  },
  {
    name: 'Project showcase', channel: 'email',
    subject: 'A look at our latest project', preheader: 'See how the work came together.',
    body: '<p>Hello {{first_name}},</p><p>We would like to share a recent Pawil Ventures project.</p><ul><li>Location and type of work</li><li>What the client needed</li><li>What we delivered</li></ul><p>You can see more projects on our website.</p>',
    cta_label: 'View our projects', cta_url: '/projects',
  },
  {
    name: 'Waterproofing reminder', channel: 'email',
    subject: 'Is your roof or basement ready for the rains?', preheader: 'A short checklist from our waterproofing team.',
    body: '<p>Hello {{first_name}},</p><p>Before the rainy season, it is worth checking a few places for early signs of leaks:</p><ul><li>Roof joints and gutters</li><li>Damp patches or peeling paint on walls</li><li>Basement and foundation walls</li></ul><p>If you find anything, we can assess it on a site visit and put the repair scope in writing.</p>',
    cta_label: 'Book a site visit', cta_url: '/book-a-visit',
  },
  {
    name: 'WhatsApp: friendly check-in', channel: 'whatsapp',
    wa_text: 'Hello {{first_name}}, this is Pawil Ventures. Are you still planning your building or waterproofing project? We can arrange a free site visit. Reply YES and we will call you.',
  },
];

export const automations = [
  {
    name: 'Welcome new subscribers',
    description: 'Sends a welcome email when someone confirms the newsletter, then a follow-up after three days.',
    trigger_type: 'subscribed', trigger_value: null, status: 'draft',
    steps: [
      { type: 'send_email', subject: 'Welcome to Pawil Ventures, {{first_name}}', body: '<p>Hello {{first_name}},</p><p>Thank you for subscribing. We share building advice, waterproofing tips and project updates from Kitengela, Nairobi and beyond.</p><p>If you are planning a project, you can request a quote any time.</p>', cta_label: 'Request a quote', cta_url: '/get-a-quote' },
      { type: 'wait', minutes: 4320 },
      { type: 'send_email', subject: 'See our recent projects', body: '<p>Hello {{first_name}},</p><p>Here are some of the homes, shops and waterproofing jobs we have worked on.</p>', cta_label: 'View projects', cta_url: '/projects' },
      { type: 'add_tag', tag: 'welcomed' },
    ],
  },
  {
    name: 'New enquiry follow-up',
    description: 'Tags a new enquiry, alerts the team two days later to follow up, and thanks the person by email.',
    trigger_type: 'lead_created', trigger_value: null, status: 'draft',
    steps: [
      { type: 'add_tag', tag: 'enquiry' },
      { type: 'send_email', transactional: true, subject: 'Thanks for contacting Pawil Ventures', body: '<p>Hello {{first_name}},</p><p>Thank you for your enquiry. A member of our team will be in touch during office hours (Monday to Friday, 8:00 AM to 5:00 PM).</p>' },
      { type: 'wait', minutes: 2880 },
      { type: 'notify_team', text: 'Follow up with {{name}} ({{phone}}, {{email}}). They enquired two days ago.' },
    ],
  },
];
