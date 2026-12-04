# Automated blog scheduler and poster

Dashboard: **Website content > Blog scheduler**.

## What it does

Posts two articles (Monday and Thursday) in the **first and third week of every month** for **one year** (48 posts). "Week 1" is the week of the month's first Monday and "week 3" the week of the third Monday. For December 2026 that gives 7, 10, 21 and 24 December, at 09:00 East Africa Time.

A few days before each slot (default 3) the poster:

1. Takes the next planned topic (title, slug, category, tags, description and outline are supplied).
2. Uses the article text staff pasted in, or asks your AI service to write it (Settings > AI).
3. Cleans the HTML, removes any H1 and checks the length (it refuses very short articles).
4. Adds **internal links**: the related service page, locations, industries, a quote link and a site-visit link (at least four), a "Related reading" list of recent posts, and a closing call to action.
5. Saves the post with the **featured image** and its description, the SEO title (60 characters or fewer) and meta description (155 or fewer), tags and category.
6. Schedules it (status published with a future date, so visitors see it only at the slot time) and emails the team a link to edit or cancel it.

Anything that cannot be prepared (no text and no AI key, article too short, AI service down) is marked **Needs attention** with the reason, the team is alerted, and it is retried up to three times.

## Modes

- **Schedule it and tell the team** (default): posts go live at their slot unless someone edits or cancels them first.
- **Save as a draft until a person approves**: nothing goes live without a click on *Approve*.

## What you can change in the dashboard

- Weeks of the month, days of the week, hour, number of months, how many days ahead to write, and the first month. *Save and re-date unposted items* moves the remaining topics onto the new dates; posts already prepared keep their slot.
- Every topic: title, slug, category, tags, related service, meta description, outline, featured image and its alt text, the slot date, and optional article text.
- **Write and schedule now** and **Write and publish immediately** for a single item. **Skip** a slot, or add your own post.
- **Renewal: add 12 more months** adds another 48 empty slots. **Suggest topics with AI** fills up to 12 empty slots at a time with topics that do not repeat existing titles.
- The finished post is a normal post under Blog posts, so it can be edited like any other.

## Good to know

- The poster runs on the server's scheduler every minute and does not need anyone logged in.
- The AI is told never to invent prices, statistics, awards or client names. Still read the first few generated articles, and use the draft mode if you want every article checked.
- Dates and times use East Africa Time throughout. A missed slot (for example if the server was off) is posted as soon as the server is back.
- Pre-written text is included for the first week, so the blog works before an AI key is added.
- The 12-month plan has 48 topics in `api/seed/blogPlan.js`. They are drafted for Pawil's services and can all be edited in the dashboard.
