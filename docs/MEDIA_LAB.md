# V0.1.4 SFU/TURN negotiation lab
The new modules are deliberately NOT imported by the public Worker or presenter/viewer UI. No live provider call or credentials are configured. All new tests inject mocks.
- server/sfu.js: existing SFU API request adapter.
- worker/turn.js: generate-ice-servers with 60–300 second TTL, filtered official endpoints, TLS-only TCP 443 diagnostic option, explicit revoke. Long sessions need credential rotation/reconnection policy. TTL alone is not a verified billing cap.
- worker/media-lab.js: serialized single-room in-memory coordinator. Host permission before publication; publish-ready gate; server-owned subscription target; viewer answer only for pending negotiation; close and preserve uncertain resources. Ready acknowledgment is client-reported, not independent SFU verification.
- src/sfu-peer.js: browser-side single-video sendonly negotiation, bounded ICE gathering and connection wait, SFU offer/answer on receiver, mid mapping, failure cleanup. Browser mock tests do not establish real media delivery.
## Blocking gates
Actual Worker/DO integration must atomically bind media actions to current member leases, reservation, and provider-side operation journal; persist pending session/track/TURN cleanup, implement alarms/reconciliation and fail closed on unknown outcomes. Unknown session allocation cannot simply be retried. Verify actual Cloudflare account free allowance and billing controls; do not claim zero cost from a client bitrate request or TTL. Publish only after independent verification where available. Integrate TURN credential revocation, cleanup retry and expiry, and new-room recovery. No live routes are exposed. Current Pages UI remains local.
## Next verification
Cloudflare runtime test, private control-plane deployment after institution approval, actual provider test with non-sensitive screen and strictly bounded duration, 1:1 across separate networks, TURN/TLS TCP 443 test, actual shutdown/usage verification. QR generation follows a verified cross-device invite URL; current local-only link must not be presented as cross-device.
Official references:
https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/
https://developers.cloudflare.com/realtime/sfu/concepts/negotiation/
https://developers.cloudflare.com/realtime/turn/generate-credentials/
