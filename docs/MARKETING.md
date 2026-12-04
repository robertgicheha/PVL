# CRM and marketing module

A built-in alternative to Brevo. Everything is in the dashboard under **Marketing and CRM**; the settings are under **Settings**.

## What is in it

| Area | What it does |
|---|---|
| **Contacts** | One list of people. Enquiries, bookings, newsletter sign-ups, website chats and WhatsApp messages are matched by email or phone so nobody is stored twice. Tags, lists, notes, activity timeline, CSV import and export. |
| **Newsletter** | The website form uses double opt-in (a confirmation email). Confirming adds the person to the *Newsletter* list as *subscribed*. Every campaign email carries an unsubscribe link and the one-click unsubscribe header mail apps use. |
| **Campaigns** | Email and WhatsApp. Pick an audience (lists, tags or everyone eligible), preview, send a test, send now or schedule. Email shows sent, opened and clicked; clicks go through signed links only. |
| **Automations** | Trigger, then steps: wait, send email, send WhatsApp, add or remove a tag, add to a list, alert the team. A person enters an automation once. Two starter automations are supplied switched off. |
| **Conversations** | One inbox for WhatsApp messages (received through the Meta webhook) and the website chat. Reply from the dashboard; unread counts show in the menu. |
| **AI** | "Write with AI" drafts emails, WhatsApp messages, subject lines and chat replies. Staff always review before anything is saved or sent. |
| **Templates** | Reusable email and WhatsApp content. Choose one when you start a campaign. |

## Consent rules (built in, please keep them)

- **Email campaigns go only to contacts marked *Subscribed*.** Website enquiries create contacts but are *not* marketing consent.
- **WhatsApp campaigns go only to contacts with WhatsApp consent.** Someone messaging you does not give consent for campaigns; it only lets you reply within 24 hours.
- Imports and manual changes need you to confirm consent, and that confirmation is written to the contact's history.
- Unsubscribed people are never re-subscribed by an import. They can only subscribe again by confirming a new sign-up email.
- Kenya's Data Protection Act, 2019 applies: be able to show when and how someone agreed.

## Setting it up

1. **Email** (Settings > Email): enter the SMTP details, press *Check login*, then send a test. Set a daily limit under your host's cap. Publish SPF, DKIM and DMARC for the sending domain first or campaigns will land in spam.
2. **WhatsApp** (Settings > WhatsApp): add the access token and phone number ID, press *Test connection*. For replies and campaign statuses, set Meta's webhook callback to `https://your-site/api/webhooks/whatsapp`, use the same verify token, and subscribe to *messages*. Also save the app secret so messages are verified.
   - Outside 24 hours of a customer's last message WhatsApp only accepts **approved templates**. Create them in Meta Business Manager, then enter the template name in the campaign or automation. Each line of the message fills {{1}}, {{2}}… in order.
3. **AI** (Settings > AI): choose Anthropic or an OpenAI-compatible service and paste your key. Keys are encrypted and never shown again.
4. **Live chat** (Settings > Live chat): choose *Built-in chat*, *Tawk.to* or *Crisp*.
   - *Built-in*: the chat button appears on the website; messages land in Conversations and the team gets an email alert.
   - *Tawk.to*: enter `PROPERTY_ID/WIDGET_ID` from the widget code. Tick the option to load the Tawk.to widget inside the dashboard too.
5. **Environment** (Settings > Environment): edits the `.env` files for the API and the website. It asks for your password, keeps a `.env.bak` copy, and changes apply after a restart. Do not change `DATA_KEY` unless you mean to: it makes backups, 2FA and saved keys unreadable.

## Personalising messages

Use `{{first_name}}`, `{{name}}`, `{{email}}`, `{{phone}}` and `{{company}}` in emails, WhatsApp messages and automation steps.

## Good to know

- The scheduler sends campaign email in batches every minute, up to the per-minute and daily limits in Settings > Email.
- "Opened" counts when an email app loads images, so it is approximate (some apps load them automatically, some block them).
- Deleting a contact deletes their history and recipient records. A campaign's totals are recalculated from what remains.
- Automations check consent when each step runs, not when the person entered.
- Not included (compared with Brevo): drag-and-drop email designer (this uses a branded layout plus a rich-text editor), A/B tests, SMS, sales pipelines and deals, and landing pages.
