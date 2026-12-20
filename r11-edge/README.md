# SHARE R11 — isolated release candidate

- R10 production is unchanged. This folder contains the candidate Edge Function, isolated storage schema, credential management utility, and tests.
- All institutions share channels 1–3; an institution can occupy all three. Channels, token scopes, participation-code uniqueness, leases, and call budgets are managed under a single transaction.
- Public channel status shows channel and organization only. After supplying valid invitation credentials, viewer can confirm presenter and room name. Participant records remain in the host's browser.
- The six institution credentials are seeded by a database administrator; use pin-admin.mjs with input via stdin and run the generated upsert as database administrator. No credential/PIN in Git. No forced rotation; administrator can replace each independently. Six-digit initial values must be supplied privately. The scoped runtime has read-only auth access. 
- Candidate endpoint: share-web-signal-r11, using existing restricted database connection and host key. Never enable it alongside unrestricted R10 access for general operation; planned cutover after verification and active R10 room drainage.
- Before public launch: apply additive schema in approved SHARE schema only, provision all six salted verifiers, validate executor and anonymous role privileges, deploy candidate, test actual three concurrent sessions, duplicate joins, code and QR on real devices, lease expiry and 30-viewer limits, then publish frontend. Rollback: restore R10 frontend and keep its original state/auth untouched.
- Run: node --test r11-edge/tests/channels.test.mjs
