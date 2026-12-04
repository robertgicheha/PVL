# Credentials register (SLA section 6): template

This file is a **blank template**. Never type real passwords here. Under the SLA, credentials live only in an encrypted password manager protected by two-factor authentication. At handover, and within 1 working day whenever asked, the client receives a **sealed copy** of the register (printed, or an encrypted file) that says where each credential is kept.

| Account | Registered in the name of | Login address | Username or sub-user | Where the secret is kept | Access held by | 2FA | Changed on |
|---|---|---|---|---|---|---|---|
| Domain registrar | Pawil Ventures Ltd | | | Password manager entry | Developer (delegated) | Yes | |
| Hosting / VPS (SSH) | Pawil Ventures Ltd | | SSH key, no password | Key fingerprint only | Developer | Key | |
| Cloudflare | Pawil Ventures Ltd | dash.cloudflare.com | | Password manager entry | Developer (member) | Yes | |
| Email host | Pawil Ventures Ltd | | | Password manager entry | Developer (delegated) | Yes | |
| Google (GA4, Search Console, Business Profile, Tag Manager) | Pawil Ventures Ltd | | Service account email only | JSON key on the server, permissions 600 | Developer (user) | Yes | |
| WhatsApp Business / Meta | Pawil Ventures Ltd | business.facebook.com | | Password manager entry | Developer (admin) | Yes | |
| Cloudflare Turnstile | Pawil Ventures Ltd | | Secret key | `api/.env` on the server | Developer | n/a | |
| AI provider (optional) | Pawil Ventures Ltd | | API key | Dashboard > Settings > AI (encrypted) | Developer | Yes | |
| Dashboard administrator | Pawil Ventures Ltd | /admin | | Password manager entry | Client owner | Yes (authenticator app) | |
| Server secrets (`JWT_SECRET`, `DATA_KEY`, `INTERNAL_SECRET`) | Pawil Ventures Ltd | `api/.env` | | Password manager entry (**DATA_KEY is essential**) | Developer | n/a | |
| Git repository | Pawil Ventures Ltd | | | Repository access list | Client and developer | Yes | |

Rules from the SLA:
- All accounts stay in the client's name. The developer works through delegated or sub-user access where the provider allows it.
- Credentials are never kept in plain text, email, chat or shared documents, and are never reused.
- All passwords are changed at handover, after any suspected breach, and when the agreement ends.
- A suspected compromise is reported to the client within 2 hours of discovery.
