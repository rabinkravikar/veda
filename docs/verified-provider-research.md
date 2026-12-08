# Verified Integration Provider Findings

This note records source-checked constraints for the provider categories requested by the Veda Dharma master brief. No account, trial, payment service, or paid integration was activated. Prices and terms can change; re-check the official pages before enabling an integration.

## Vedic astrology and ephemeris

- A local calculation stack is preferable for this project. The MIT-licensed SV-stark Jyotish Flutter/Dart library advertises sidereal charts, divisional charts, Nakshatras, Vimshottari Dasha and transit features, but it is not a turnkey Node/Express service and its Swiss Ephemeris dependency has separate licensing terms.
- Astrodienst currently offers Swiss Ephemeris under AGPL or a Professional License; its official price page lists CHF 700 for six years. Do not embed it in a distributed or hosted commercial product without resolving AGPL obligations or obtaining the Professional License.
- Skyfield is an MIT-licensed local astronomical library; DE440s is a 32 MB JPL kernel for 1849–2150. Skyfield is not itself a Jyotisha/Panchanga engine: Veda Dharma would still need documented rules for ayanamsha, Tithi, Nakshatra, sunrise, calendar conventions, and validation against a trusted Panchanga source.
- AstroLogics documents hosted Vedic API features and a free tier of 3,000 credits per 30 days, but it requires an account/key, sends birth details to a third party, has no uptime commitment on Free, and its paid tier starts at ₹999/30 days plus GST. It is not an anonymous or local calculation path.

Sources: [SV-stark Jyotish library](https://github.com/SV-stark/jyotish-flutter-library-fork), [Astrodienst Swiss Ephemeris licensing](https://www.astro.com/swisseph/swephinfo_e.htm), [Swiss Ephemeris pricing](https://www.astro.com/swisseph/swephprice_e.htm), [Skyfield](https://rhodesmill.org/skyfield/), [Skyfield JPL files](https://rhodesmill.org/skyfield/planets.html), [AstroLogics pricing](https://developers.astrologics.in/pricing), [AstroLogics API reference](https://developers.astrologics.in/reference/kundli).

## Payments: AED, USD, INR, NPR

There is no one gateway verified to support all four currencies with all corresponding merchant-country settlement paths. Customer presentment currency and merchant settlement currency are not interchangeable. Real checkout needs an eligible merchant account, KYC/bank approval, server-side credentials, webhooks, and provider-specific integration:

- Stripe supports UAE and India accounts in its current country list but not Nepal; public standard pricing shows a 2.9% + 30¢ domestic-card headline with additional international/conversion fees. Country-specific rates and settlement currency must be checked for the actual merchant account.
- Razorpay's reviewed docs establish India as an eligible market for the documented international/subscription products; UAE and Nepal merchant eligibility were not verified in those pages. Its headline pricing page shows 2% + GST.
- Telr is a UAE-focused gateway requiring a valid trade license and merchant/acquirer setup. Its public price page lists fixed monthly tiers and transaction fees; it supports recurring agreements but needs server-side signature validation.
- Khalti is Nepal-focused, requires a Nepal-registered company and KYC, and operates in NPR. The reviewed docs did not establish recurring billing or webhook-signature support.
- PayTabs supports UAE merchant onboarding, but pricing and some subscription/webhook/currency details require confirmation directly with the provider.

Veda Dharma must not simulate payment success. Until an owner-selected gateway is onboarded and credentials/webhooks are configured, paid checkout and subscription activation must remain disabled; a browser redirect alone must never grant entitlement.

Sources: [Stripe global availability](https://stripe.com/global), [Stripe pricing](https://stripe.com/pricing), [Stripe subscriptions](https://stripe.com/docs/billing/subscriptions/overview), [Stripe webhook signatures](https://stripe.com/docs/webhooks/signatures), [Razorpay pricing](https://razorpay.com/pricing/), [Razorpay international payments](https://razorpay.com/docs/us/payments/international-payments), [Telr pricing](https://telr.com/pricing/), [Telr recurring billing](https://telr-api.readme.io/reference/repeat-billing.md), [Khalti gateway](https://khalti.com/payment-gateway/), [Khalti docs](https://docs.khalti.com/), [PayTabs pricing](https://paytabs.com/en/pricing/), [PayTabs onboarding](https://support.paytabs.com/en/support/solutions/articles/60000716345-merchant-s-onboarding-journey).

## Location and timezone

- A no-account local option is a downloaded GeoNames worldwide gazetteer for place search/coordinates plus `timezonefinder` and IANA timezone data for offline coordinate-to-timezone lookup.
- GeoNames' hosted web services are free with attribution but require a username and have published request quotas.
- Public Nominatim is not an unrestricted production geocoder: the official policy caps each app at one request/second, requires an identifying User-Agent/Referer and OpenStreetMap attribution, expects caching, and may withdraw access. Do not send confidential birth details.
- Coordinate lookup and date-specific timezone conversion are separate from astronomical/Panchanga calculation.

Sources: [GeoNames downloads and terms](https://www.geonames.org/export/), [GeoNames API](https://www.geonames.org/export/web-services.html), [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/), [timezonefinder API](https://timezonefinder.readthedocs.io/en/latest/4_api.html), [IANA time zones](https://www.iana.org/time-zones).

## Voice and video consultations

- Jitsi Meet can be self-hosted and embedded through its IFrame API, but production operation still requires a server/domain, TLS, firewall/NAT/TURN configuration, monitoring and secure-domain/moderator controls. The public `meet.jit.si` defaults are not a suitable private paid-consultation baseline.
- Daily offers 10,000 participant-minutes/month in its published free tier, then usage-based pricing, but requires a provider domain/key and short-lived room-scoped tokens from Veda Dharma's backend.
- LiveKit can be self-hosted or used as a hosted service. Self-hosting shifts infrastructure/operations costs to Veda Dharma; its tokens require server-side signing and explicit grants. Recording is a separate opt-in operation.
- No call provider is live without a selected provider/domain or server and appropriate secrets. Recording must remain off unless explicit consent and retention controls are added.

Sources: [Jitsi IFrame API](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/), [Jitsi security](https://jitsi.org/security/), [Daily pricing](https://www.daily.co/pricing/video-sdk/), [Daily token controls](https://docs.daily.co/docs/guides/privacy-and-security), [LiveKit self-hosting](https://docs.livekit.io/transport/self-hosting/), [LiveKit token grants](https://docs.livekit.io/frontends/reference/tokens-grants/), [LiveKit pricing](https://livekit.io/pricing).

## Email, SMS, and push

- Resend's current official transactional-email pricing lists Free at $0 for up to 3,000 emails/month, capped at 100/day; Pro is $20/month for 50,000 emails/month, with a published $0.90 per 1,000-email overage. Production sending requires a Resend account/API key and a verified sender domain with DNS records; the Email API accepts a sender, recipient, subject, and message body. The free tier is not an unlimited production commitment.
- Firebase Cloud Messaging is listed as no-cost on Firebase's current pricing page. Its HTTP v1 server API is available, but sending requires Google Application Default Credentials or a securely stored Firebase service-account key and OAuth authorization. iOS additionally requires APNs setup. Browser push needs HTTPS, a service worker, user permission, and confidential device subscription/token handling; FCM itself does not provide the application's hosting or subscription-management layer.
- SMS is carrier- and country-specific and generally not free for production. UAE, India, and Nepal have different sender/registration limits; AWS's reviewed country table reports Nepal and UAE do not support international SMS sending through that route, while India's local routes require TRAI/DLT registration.
- Veda Dharma's persistent in-app notifications are the local source of truth. External email/push/SMS are not configured or sent. If later enabled, use transactional mail rather than marketing, track consent/preferences, and avoid placing sensitive birth or consultation details in message payloads.

Sources: [Resend pricing](https://resend.com/pricing), [Resend Send Email API](https://resend.com/docs/api-reference/emails/send-email), [Resend verified domains](https://resend.com/docs/dashboard/domains/introduction), [Firebase pricing](https://firebase.google.com/pricing), [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging), [FCM HTTP v1 server authentication](https://firebase.google.com/docs/cloud-messaging/send/v1-api), [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [AWS SMS country capabilities](https://docs.aws.amazon.com/sms-voice/latest/userguide/phone-numbers-sms-by-country.html), [AWS India SMS registration](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html), [Twilio international SMS guidance](https://www.twilio.com/docs/messaging/guides/sending-international-sms-guide).

## Local decision

The codebase is staying local. No paid service, third-party account, API credential, or public deployment is being activated. Resend and FCM are research candidates only: no provider has been selected, no provider SDK has been added, and no provider-specific software license has been adopted. Provider choice, data handling/consent, and credential setup remain owner decisions. Integrations that require external credentials are blocked, and the application must not claim their behavior is operational before end-to-end verification.
