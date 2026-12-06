# The Crypto Race

**Product companion README · 2026-12-05**

Independent public observatory of AI-assisted cryptanalysis and quantum computing versus blockchain security. Bitcoin is the flagship; Ethereum and other networks are included where comparable evidence exists. This is not a trading tool or an investment service.

## Read first

- The full product proposal will accompany the next development request.
- [Product and UI diagrams](doc/intakes/The-Crypto-Race-Diagrams-2026-12-05.md): editable Mermaid diagrams of the application, UI, wizard, update cycle and trust boundaries.

These are planning artifacts, not an implemented application. Exact libraries, repository layout and deployment architecture remain technical-team decisions.

## Non-negotiable application boundary

The public website is a responsive **static frontend only**. It contains the current published state, historical observations, forecasts, source references, methodology and aggregate community results as public static assets. Anyone may read or download these public data files. No public application API, persistent application server, custom authentication, visitor-facing database or visitor-triggered AI processing is required.

All ordinary interactions (tabs, charts, filters, theme, countdown, calculator and wizard) execute locally in the browser. They do not submit data to our system. **Google Forms is the sole public input channel** for opinions, feedback and research links. Do not add custom contact forms, comment systems, audio uploads or hidden submission endpoints. A modern invitation links to the actual Google Form; its native styling is outside our control.

A private scheduled runner is the only project-controlled processing layer. It retrieves public sources and private survey responses, validates data, calculates indicators, optionally uses AI to interpret evidence, and publishes a new static release. Default cadence: every 12 hours UTC, configurable later. The runner has no visitor-facing endpoint.

## Public versus private data

| Public static assets | Private processing only |
|---|---|
| Current verified observations and release manifest | API keys and deployment credentials |
| Historical observations, forecasts and correction log | Raw Google Form responses and verified emails |
| Normalized evidence, source links and methodology | Stable account hashes and moderation records |
| Aggregate community results and opted-in recognition | Raw comments, private source payloads and processing logs |

Public does not mean unlicensed: publish normalized facts, permitted excerpts and links, not full copyrighted source content. Never publish secrets, personal identifiers or raw survey data even in a repository, build artifact, source map or debugging file. Public snapshots are intentionally reusable subject to their applicable licenses. Use small-cell suppression and consent for recognition.

## User experience

One page, five anchor sections: The Race, Explore the Future, Blockchain Defenses, Community Pulse, Evidence & Intelligence. Observed history is the default chart mode; future scenarios are separate, with a faint optional preview beyond today. Provide a single wizard with quick and advanced controls. Keep network price and activity in a compact expandable context panel. Modern light/dark themes, accessible animation, keyboard support and reduced-motion settings are required. The countdown must show the scheduled update, not imply guaranteed publication.

## Cloudflare: free-tier protection policy

Goal: protect availability and reduce unnecessary origin load without making public evidence difficult to access. Use free capabilities only; no paid WAF add-ons, advanced bot products, paid rate limiting or paid Workers dependency. The following are proposed settings to verify in the actual account before launch, not a claim that every feature is available on every free product.

| Control | Proposed use |
|---|---|
| CDN cache | Cache public static files at the edge. Use long TTLs for immutable versioned files; short TTL or revalidation for manifest and HTML. |
| DDoS protection | Keep included automatic protections enabled. |
| Free managed WAF rules | Enable applicable included rules; review false positives. |
| Free custom WAF rules | If available, use narrowly scoped rules for clearly abusive requests and unexpected methods on static paths. Do not block legitimate GET/HEAD or accessibility tools. |
| Free rate limiting | If the account includes a usable rule, target unusually frequent requests to selected expensive or repeatedly fetched paths; start conservatively and verify limits and supported actions. |
| Bot Fight Mode | Consider only after testing. It can challenge legitimate automation and may not support granular exceptions. Leave off if it harms research access or indexing. |
| robots.txt | Publish crawler guidance; voluntary only, not a security control. |
| Static origin | Prefer hosting without an independently exposed mutable origin. Check alternate hostnames and direct-origin bypasses. |

Do not use blanket country bans, global challenges or aggressive per-IP limits by default. Shared networks and legitimate researchers may generate bursts. Do not put a CAPTCHA in front of ordinary readers. Prefer caching first; use challenges or temporary rate limits only for clearly excessive activity. Provide public bulk snapshots or compact archives so legitimate consumers do not need to scrape every chart. Avoid unnecessary browser polling. Test normal navigation, data downloads, search indexing and update propagation after any rule change.

**Limitations:** public data cannot be guaranteed unscrapable. Edge protection reduces abuse and origin load, not access to public facts. Free plan entitlements, quotas, rule actions and hosting compatibility can change. Google Forms is on a separate domain and is not protected by our Cloudflare rules. Its own authentication and abuse protections do not guarantee immunity from flooding. No real-time custom ban service is planned; the scheduled runner can exclude abusive responses from published aggregates.

Official documentation for implementation-time verification:

- [Cloudflare caching](https://developers.cloudflare.com/cache/)
- [Cloudflare WAF](https://developers.cloudflare.com/waf/)
- [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)
- [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/free/)
- [DDoS protection](https://developers.cloudflare.com/ddos-protection/)

## Release and operational expectations

Prefer keyless RSS, public APIs and repositories; manually configure only necessary AI, Google and deployment credentials. Verify exact source endpoints, terms and quotas before enabling. Keep scheduled processing idempotent, prevent overlapping jobs, and publish coherent versioned releases only after validation. Retain last good data on failure and expose freshness warnings. Keep scientific measurements separate from hypothetical forecasts and community opinions. Do not generate a technical verdict from sentiment or unsupported numbers.

## Launch checklist

- [ ] Static site works without a running application server or private API.
- [ ] Browser network inspection confirms no custom submission endpoint or visitor-triggered AI call.
- [ ] Google Forms is the only external input; verified account deduplication allows daily changes.
- [ ] Public files and build artifacts contain no credentials, emails, account hashes or raw responses.
- [ ] Observed and forecast chart modes are clearly distinct; formulas and source dates are inspectable.
- [ ] Wizard runs locally and handles insufficient evidence without invented results.
- [ ] Countdown and published manifest agree with configurable schedule; failed run preserves last good data.
- [ ] Cloudflare free-plan entitlements and actual rules are verified; no paid features enabled.
- [ ] Cache and security settings preserve normal access, public downloads and fresh releases.
- [ ] Source licensing, privacy, retention and scientific validation reviewed before public launch.

## Open decisions

The exact hosting product, cache rules, free rate-limiting entitlement, deployment credentials and source integrations require implementation-time verification. Scientific crossover models need validation against compatible research and hardware data. Google Forms supports account-level rather than person-level deduplication; its real-time submission restrictions remain limited. No security guarantee or universal blockchain attack probability is implied.
