# App audit — 18 December 2026

## Verified

- Live checks for independent conference, fellowship, MyGov quiz and university mathematics sources; new suggestions added only to the review queue.
- Rolled-back bulk publication audit: within-batch and existing-event duplicates, expired entries, repeated confirmations, quiz event type and non-admin rejection.
- Discovery tests: interest matching, event types, deadline windows, missing dates, location, prize minimums, closed listings and undergraduate/graduate text distinction.

- Direct Devfolio and MLH parsers tested against live public listing pages. A simulated outage of all Brabble feeds still returns independent listings.
- Rolled-back import tests: duplicate entries within a batch, repeated refreshes, dismissed decisions, existing published events and separate annual editions. Database imports use a transaction lock to prevent concurrent refresh races.

- Expanded email extraction regression checks cover full descriptions, prose organizers, split labels, forwarded mail, company abbreviations, named months, AM/PM times, safe-link unwrapping, URL ranking and registration/submission date separation. Real PDF text extraction also passes.

- Personal milestone audit: default registration/start dates, multiple custom submission tasks, saved completion/importance, and isolation from other student accounts. Fixtures rolled back.
- Email PDF import test: actual PDF text extraction, linked URL, title, prize parsing, registration versus submission date separation, and rejection of invalid/ambiguous dates. Admin-only route checks remain server enforced.

- Production TypeScript/build checks (see deployment result).
- Rolled-back database fixtures: project creation with multiple skills, tracking a hackathon, sending and accepting a friend request.
- Students cannot edit another student's project or see another student's tracked registrations/private profile.
- Students cannot access the admin candidate queue; the existing configured admin can access candidates and student analytics.
- A password change sets the server-owned password setup timestamp. Clients cannot write that timestamp through their profile update grants.
- Calendar IST day rollover and Google Calendar UTC timestamps, duration, timezone and encoded text.
- Database test accounts and events were rolled back, leaving no fixtures behind.

## Authentication changes

Students now sign in with email and password. First-time students and existing students without passwords verify an email code and choose a password. Forgot password verifies an email code before allowing a new password. The college email restriction remains active. Password setup markers come from Auth database triggers, not user-editable metadata.

## Required before broad student launch

- Complete first-time signup with a real student inbox, check delivery, enter the code, set a password, sign out and sign back in.
- Complete Forgot password with that inbox, verify the replacement password works and the old password fails.
- Test the full signed-in UI on desktop and mobile with two real accounts, including image upload and notification refresh.
- Verify the existing admin's password sign-in and email recovery with its owner.

This audit did not send verification emails or reset a real user's password. Full browser/inbox testing remains pending; the app is not certified launch-ready by build and database checks alone.

Supabase security advisors report leaked-password protection is disabled. The invitation table deliberately has no client access policy, and the friend-request RPC deliberately performs a privileged lookup after checking the signed-in user. Those two advisor entries reflect the intended access model.

2026-12-19: Added admin-managed importance, priority-first filtered discovery, a single Add all action beside review filters, and guarded admin-email grants/listing. Verified with scripts/test-discovery.mjs and scripts/audit-admin-priority.sql (all fixtures rolled back), including duplicate grants, invalid emails, existing student promotion, setup-required admins, and non-admin rejection. No real admin invitations created by tests.
