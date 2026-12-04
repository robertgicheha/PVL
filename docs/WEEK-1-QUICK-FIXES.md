# Week-1 quick fixes on the current WordPress site

These apply to the **live WordPress site** and need its admin login. **None has been applied yet.**
Back up the site first. Client sign-off: "Leads tracked and reaching WhatsApp".

| Fix | Steps | Check |
|---|---|---|
| Newsletter shows `[mc4wp_form id="20801"]` | Confirm the Mailchimp for WordPress plugin is active, connected, and that form 20801 exists. If the footer widget does not run shortcodes, place it in a shortcode block or widget | Form shows; a test sign-up reaches Mailchimp |
| WhatsApp button | Add a click-to-chat button to `https://wa.me/254708292674` with pre-filled text (confirm the number). A WhatsApp-related content type already exists on the site, so check for an installed plugin first | Opens a chat on a phone |
| GA4 and Tag Manager | Create both in Pawil's Google account; add the GTM snippet; add GA4 and call, WhatsApp and form events | Events appear in GA4 real time |
| Cookie banner | Add a consent plugin that **blocks** tags until consent and supports Google Consent Mode. Do this before or together with analytics | No analytics cookies before accepting |
| Address and map | Add "Janla Building, Namanga Road, Kitengela" to the footer and contact page, with a map | Visible on mobile |
| Version tag | Remove the Slider Revolution generator meta tag and keep the plugin updated | View source shows no version |
