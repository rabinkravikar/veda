# Panchanga and Jyotisha: provider choice and honest limits

## What the local build uses

The calendar and chart calculator run locally in the Veda Dharma backend; there is no account, API key, paid service, or external transmission of birth details. The astronomical substrate is [Astronomy Engine](https://github.com/cosinekitty/astronomy), an MIT-licensed JavaScript library. Its upstream documentation describes solar-system positions and topocentric rise/set calculations, with a stated accuracy of about ±1 arcminute and tests against NOVAS/JPL Horizons. The app uses its apparent ecliptic positions for the Sun, Moon and visible planets, plus the engine's observer-based Sun rise/set routines.

The local Panchanga calculations apply conventional angular boundaries for tithi, nakshatra, yoga and karana, evaluated at local sunrise. The local Vedic chart uses whole-sign houses, D1/D9/D10 plus selected additional vargas, mean lunar nodes and a clearly labelled linear Lahiri/Chitrapaksha approximation anchored at J2000. These conventions are explicitly reported by the API. Astronomy Engine is an astronomy engine—not a ready-made Panchanga or Vedic astrology service—and the project does not claim its current output is independently certified against a Nepal government, temple or Drik Panchang calendar.

Gregorian-to-Bikram Sambat conversion uses [@sbmdkl/nepali-date-converter](https://github.com/sbmdkl/nepali-date-converter), MIT-licensed. Its published range is 1921–2040 AD / 1978–2099 BS; boundary checks in this build confirm available Gregorian dates from 1921-04-13 through 2040-12-31. Unsupported dates are not labelled with an invented BS date.

## Why Swiss Ephemeris was not integrated

[Swiss Ephemeris' official licensing page](https://www.astro.com/swisseph/swephinfo_e.htm) says its developer must choose either AGPL or its Professional License before distribution or public-service use. The AGPL route requires the whole combined project to be AGPL-compatible; the alternative is a commercial license. Its current official price page lists the Professional Edition at **CHF 700 for six years** ([official price list](https://www.astro.com/swisseph/swephprice_e.htm)). Although Swiss Ephemeris is the higher-precision Vedic-oriented option, this project's existing private/local distribution and no-paid-service constraint do not establish permission to use it. It is therefore not bundled or represented as the active engine.

## Hosted API comparison reviewed

| Option | Published coverage and terms | Decision |
|---|---|---|
| [Prokerala Astrology API](https://api.prokerala.com/docs) | The official API pages advertise Vedic horoscope charts, Dasha, Yogas, Daily Panchang and calendar systems. The official [pricing page](https://api.prokerala.com/pricing) currently lists a $0 plan with 5,000 credits/month and 5 requests/minute; paid displayed plans start at $19/month promotional pricing for 100,000 credits/month (Ruby), with higher tiers shown. It requires an API account and Client ID/Secret using OAuth client credentials ([getting started](https://api.prokerala.com/getting-started)); endpoint credit consumption varies. | Not integrated: would transmit location/birth inputs to a third party and requires credentials; owner has not selected/configured this service. The free quota is not a local calculation engine or a guarantee of unlimited access. |
| [VedicAstroAPI](https://vedicastroapi.com/features/) | The official [pricing page](https://vedicastroapi.com/pricing/) advertises a 14-day no-card trial and Vedic plans from ₹1,499 for 30,000 calls (Limited) and ₹2,499 for 75,000 calls (Complete), excluding GST; its pages advertise basic Kundali/matching/Panchang and 20+ languages, but public feature detail is less granular than a complete endpoint schema. Its [terms](https://vedicastroapi.com/tnc/) state that paid fees are non-refundable and API access may be rate-limited, changed or discontinued. | Not integrated: requires account access and recurring paid plan for sustained use; exact endpoint coverage and current terms should be contractually checked before selection. |

Prices, quotas and vendor terms can change; these are the published pages reviewed for this implementation, not purchase recommendations. No service account, key, payment or deployment was activated.

## Product boundary

The calendar remains public and free. Computed tithi/vrata markers are labelled as calculations; only source-verified editorial calendar records may appear as festival announcements. Location and timezone are supplied by the user, including custom coordinates for international places. Reminders are browser-local and require user permission; they are not server push notifications and will not fire when the browser/app is closed.

Basic Kundali and planet/sign/nakshatra information can be calculated locally. Detailed chart data is feature-gated through the master-admin configuration and existing verified membership entitlement; a display setting alone never creates paid access. Ashtakavarga, Shadbala, complex yoga/dosha analysis, predictive interpretations and detailed PDF reports remain marked not configured until a suitable calculation/content method is added and validated.

## References

- [Astronomy Engine source and license](https://github.com/cosinekitty/astronomy)
- [Swiss Ephemeris licensing](https://www.astro.com/swisseph/swephinfo_e.htm)
- [Swiss Ephemeris official pricing](https://www.astro.com/swisseph/swephprice_e.htm)
- [Prokerala API documentation](https://api.prokerala.com/docs)
- [Prokerala pricing](https://api.prokerala.com/pricing)
- [Prokerala authentication guide](https://api.prokerala.com/getting-started)
- [VedicAstroAPI features](https://vedicastroapi.com/features/)
- [VedicAstroAPI pricing](https://vedicastroapi.com/pricing/)
- [VedicAstroAPI terms](https://vedicastroapi.com/tnc/)
- [Nepali date converter repository](https://github.com/sbmdkl/nepali-date-converter)
