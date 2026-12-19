# SNUC Tech Society

A responsive opportunity discovery and student portfolio application for Shiv Nadar University Chennai. Built with Next.js, TypeScript, Supabase, and PostgreSQL.

## Run locally

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill the values.
3. Apply the additive migrations in `supabase/migrations` to the existing SNUC Tech Society Supabase project. The live project already has these migrations applied.
4. Configure Supabase Auth email OTP and custom SMTP. Set both the **Confirm signup** and **Magic link** templates to the HTML in `supabase/email-templates`, with subject `Your SNUC Tech Society sign-in code`. Both templates must use `{{ .Token }}` so first-time and returning users receive a code. Keep email confirmation enabled. The `handle_new_user` trigger accepts any prefix at `@snuchennai.edu.in`, or an invited admin address.
5. Run `npm run dev`.

Without Supabase variables the app opens in **interface preview** with three explicitly labelled illustrative events. No preview data is written to a database.

## First admin

`nagadheepann@gmail.com` is already in `public.admin_invites` on the live project. Use **Admin → First-time setup** to verify its email code and set a password. Future admin sign-ins use email and password; password recovery uses an email code. A second admin can be added to the invite table later. Do not expose the service role key in browser code.

Students choose **Create account / set password** the first time, verify an email code sent to `@snuchennai.edu.in`, then set a password of at least 12 characters. Later visits use **Sign in** with email and password. **Forgot password** verifies another email code before letting the student set a replacement password. Existing students without a password can use the setup path. The opportunity dashboard requires password setup. Admin data access remains disabled until admin password setup is completed. See [AUDIT.md](AUDIT.md) for verified checks and remaining launch checks.

Students can add a photo, status, branch, class, year, and chosen interests on **My profile**. Friend requests are sent to registered SNU Chennai students by email address and appear in the recipient's in-app notifications. The recipient can accept or decline. There is no outbound friend-request email yet. Students can optionally enter a prize amount on an achievement. The **Student analytics** admin page filters participation and student-reported prizes by year, branch, and class; its figures do not verify organizer registrations or award claims.

## Event recommendations

Additional independent sources cover conferences (WikiCFP computer-science RSS), fellowships (Opportunity Desk's fellowship RSS), quizzes (the Government of India MyGov Quiz page), and university mathematics competitions (the IMC organizer website, shown in the Olympiad category). These join the existing Devfolio, MLH and Brabble import jobs. Unknown organizer, deadline or eligibility details remain for review. Date-only closing dates use end of day IST for reminders and are identified as such in the imported description; confirm the provider's exact closing time.

Admins can use **Add all** for the current filtered queue, or **Add all below** for rows after the chosen entry in that filtered order. A review dialog shows the exact selection and missing-data warnings before publishing. The database rechecks admin access, duplicates, current pending status and expired deadlines, then publishes each batch atomically. Retrying does not publish duplicates. Large selections are processed in batches of up to 500.

Student discovery includes separate type tabs for quizzes, topic/format/location/deadline/prize/audience filters, interest matching, closed-event hiding and 18-item progressive loading. Audience and topic filters match source text; they do not certify eligibility. Event and review lists are fetched in pages so the default API row limit does not silently truncate larger lists.

Students can add any number of personal track dates to each opportunity, mark them important, or cross them off as done. Dates are private to the student and grouped by competition color in Calendar. Registration deadlines and event starts are seeded when an event is tracked. Custom dates are saved at 09:00 IST. Google Calendar links create separate entries; they are not a live sync.

Admins can import a text-based email PDF in **Add an opportunity** (3 MB, up to 20 pages). The server extracts text and embedded links, puts the cleaned email body into the event description, and detects organizer names from labels or sentences such as “organized by” and “X is hosting”. It ranks registration links above generic websites and supports named-month dates and explicit AM/PM times. Headers, signatures and disclaimers are removed; the admin can inspect source text and organizer evidence before publishing. Importing another file replaces all extracted fields, including blanks. The original PDF is not stored or published. Scanned, encrypted, or unreadable PDFs require a readable printout or manual entry. Ambiguous numeric dates such as 03/04/2027, unknown organizers, and foreign timezones remain for admin review.

The admin dashboard imports directly from [Devfolio's public explore page](https://devfolio.co/explore), [MLH Hack Days](https://www.mlh.com/programs/hack-days/events), and MLH's current season calendar, alongside [Brabble's public RSS feeds](https://brabble.ai/developers) for Unstop, hackathons, Chennai events, and case competitions. Direct importers read structured data embedded in public pages; they do not depend on Brabble or claim to use a documented developer API. Devfolio details are enriched from up to 12 public event pages per refresh. Each MLH listing reads up to three pages. A source failure does not block the other sources. Source health and listing counts appear after an admin refresh.

All imported items stay in review until an admin publishes them. Registration deadlines and event start dates are stored separately; an MLH start date is never presented as an application deadline. Direct listings retain their original URLs and attribution. Duplicate checks normalize tracking URLs and titles, then compare dates within 120 days to match the same event while preserving annual editions. An atomic database import checks both candidate history and published events, preserves dismissed/added decisions, and enriches matching pending entries with direct-source details. Duplicate pending entries are hidden while preserving their source history. Listings with substantially different titles may still require an admin to identify a duplicate. Admins can also add opportunity URLs or placement email PDFs manually.

The import endpoint accepts a signed-in admin's access token on POST. Vercel's daily cron calls GET `/api/import-events` at 02:15 UTC with `Authorization: Bearer $CRON_SECRET`. Set `CRON_SECRET` to a long random value in the Production environment. The importer keeps dismissed and already published listings out of the pending queue.

The public feed supplies suggestions, not guaranteed event facts. Admins must check deadline, eligibility, location, prize, and organizer against the official event page before clicking Add. Registrations occur on the organizer's site; the student status in this app is self-reported.

## Deployment

The code is linked to the existing `tech-society-snuc` Vercel project and `SNUC Tech Society` Supabase project. Production Vercel variables for the Supabase URL and publishable key are supplied by the existing integration. The live URL is `https://tech-society-snuc.vercel.app`. Configure SMTP and allowed redirect URLs before inviting students. Use a separate Supabase project for future preview deployments. Confirm the college email domain and format, then test account creation, admin permission boundaries, imports, and backup recovery before inviting students.

## Branding

Visual direction follows the blue and white university identity shown on [SNU Chennai's official site](https://www.snuchennai.edu.in/) and [its 2026 information brochure](https://www.snuchennai.edu.in/wp-content/uploads/2026/01/Information-Brochure.pdf). The locally stored logo image is a press copy of the SNU Chennai university wordmark. Confirm usage rights or replace it with an approved university asset before public launch.

Admins can flag an opportunity as **Most important** while adding it, in the review queue, or on a published Discover card. Publishing copies the flag; feed refreshes cannot set or clear it. Discover includes a Most important filter and ranks flagged matches first for every sort, while respecting all other filters.

The review queue has one **Add all** button beside its filters, applying to the filtered selection through the existing review dialog. Cards retain only individual publish/dismiss actions.

**Admin access** lets a fully configured admin approve another email (any domain). New users complete Admin → First-time setup with an email code and password. Existing student accounts are promoted without losing their work and must complete admin password setup. No invitation email is sent automatically. The database records who granted access, normalizes email addresses, and rejects non-admin callers; invitation records remain inaccessible directly.
