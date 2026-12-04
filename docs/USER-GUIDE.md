# Dashboard user guide

## Signing in
Go to `pawilventures.com/admin`. The first time, scan the QR code with an authenticator app. After that you need your password and a 6-digit code. Several wrong attempts lock the account for a while. Lost your phone? An Admin can select **Reset 2FA** under Users and roles.

## Roles
| Role | Can use |
|---|---|
| Admin | Everything |
| Editor | Website content, media, analytics, AI search |
| Sales | Leads, bookings, subscribers, analytics |

## Enquiries
1. **Leads** lists every form submission with where it came from.
2. Open a lead to call or WhatsApp the client, set the stage (New → Contacted → Quoted → Won or Lost), assign an owner, add notes and set a follow-up reminder.
3. **Export to Excel** downloads the list using the current filters.
4. Under "Alerts and messages", **skipped** means that channel is not set up and **failed** means every retry failed. The enquiry itself is always saved.

## Bookings
A visitor's booking starts as **requested**. Set it to **confirmed** to tell the client. A reminder goes out in the 24 hours before the visit. Cancelling frees the time slot.

## Publishing a blog post
1. **Blog posts > Add new**. Write the title, summary and content. Do not add a Heading 1: the title already is one.
2. Upload a main image and describe it.
3. Choose a category, author and **linked service page**.
4. Work through the **SEO checklist** beside the form.
5. Set Status to **published**. Leave the date blank to publish now, or set a future date (East Africa Time) to schedule it.

## Projects
Fill in client type, location, value band, duration, scope and outcome to make a case study. Only filled-in fields appear. Set **Project stage** truthfully; "unconfirmed" shows no stage.
Client name and WhatsApp number are private. For a **completed** project with a number, the system sends **one** review request. Enter a number only if the client has agreed to be contacted.

## Undoing a change
Open the item, find **Change history**, choose **Load previous version**, check it and **Save**. Deleted items have no button to restore them; ask the developer.
If you change the web address (slug) of a published page, a redirect from the old address is created.

## Other screens
- **Media library:** images are resized automatically and location data is removed.
- **Team and authors / Certifications:** these appear on the website once you publish entries.
- **AI search (GEO):** once a month ask ChatGPT, Gemini and Perplexity the same questions and record whether Pawil is named.
- **Settings:** phone, address, links, tracking and chat IDs, estimator rates and the company profile PDF. Only tick "approved" when the rates are Pawil's real figures.
- **Security and backups:** login history, access log, blocked addresses, consent log and backups.

## When someone leaves
Users and roles > **Disable**. Their access stops at once. Also change any shared passwords outside the website.

## Help
Contact Omnivia Technologies using the channels and response times in section 4 of the SLA.

## Running the whole website from the dashboard

- **Home page** (Website content > Home page): switch sections on or off, reorder them, change their headings, text, buttons and how many items they show. The hero is the page called "Building spaces that last" under Pages.
- **Menus and branding**: edit the main menu (it becomes the hamburger menu on phones and tablets), the header button, footer links, footer text, an optional announcement bar and maintenance mode.
- **Blog scheduler**: see `BLOG-SCHEDULER.md`.
- **Cards and blocks**: the why-choose-us cards, process steps, vision/mission/values and optional headline figures.
- **Industries, services, projects, testimonials, FAQs, locations, pages**: add, edit or unpublish each from its own list. Every change shows on the website within a minute.
- **Server**: health of the machine, database and background jobs, a backup button, recent errors and (on the live server) restart buttons.

## Home page layout and the quote form
- **Home page:** the default layout follows the approved design (hero, service cards, figures, featured projects, process, testimonials, contact form). Extra sections such as the dark services band, "Who we are", the Kenya map and the blog are switched off but ready: turn them on in Home page.
- **County and town:** the quote and booking forms load the 47 counties from the website's own address list, then the towns of the county the visitor chooses. If a town is missing the visitor picks "Other" and types it. County and town are saved with every enquiry and appear in the Excel export. The lists are in `api/seed/kenyaGeo.js`.
