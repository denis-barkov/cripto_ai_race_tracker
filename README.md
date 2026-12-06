# The Crypto Race — AI vs Blockchain — Live Monitor

**Can blockchains evolve fast enough to withstand emerging cryptographic threats?**

The Crypto Race tracks how advances in AI and quantum computing are changing the outlook for blockchain security. Bitcoin leads the coverage, with Ethereum and other networks included as comparable evidence becomes available.

Follow verified findings and historical trends, explore future projections, test your assumptions in an interactive simulator, and see what the community expects. Each view shows the evidence behind it and where the data is still missing.

## Local beta · 0.3.0v

The browser UI uses standard HTML, CSS, JavaScript and Canvas. Inter is served locally with its [font license](site/static/fonts/OFL-Inter.txt). Vite builds the static files, and Cloudflare Workers Static Assets serves them without a request handler. A separate private Node.js runner handles collection and publication.

Use Node.js 24.22 or another release supported by the pinned Cloudflare CLI (`^22.23.0`, `^24.22.0`, or `^26.12.0`) and npm.

```sh
make setup
make demo
make preview
```

Open `http://127.0.0.1:4173`. `make demo` builds a local release with a year of simulated Bitcoin and Ethereum resource readings, chart milestones, and a week of sample community votes. Switch between Bitcoin, Ethereum, and the blockchain overview. Choose a technology scenario and defense plan, then open **Simulate your own scenario** for custom settings. The future timeline uses calendar years and labels hardware roadmap targets, modeled resource crossovers, and hypothetical protection events separately. `make cron` fetches public sources and switches the local bundle back to live data. Demo releases stay in a separate local directory and are excluded from production builds. Restart `make preview` after rebuilding to load new assets. Use `make check`, `make test` and `make test-browser` for verification. The browser checks use installed Chrome by default.

With the preview running, `make test-browser` saves the latest passing Chrome screenshots to the Git-ignored `.local/screenshots/` folder. The set covers the desktop and mobile dashboard in both themes, active scenario controls, and the defenses and community panels. Run `RACE_SCREENSHOTS=0 make test-browser` to skip capture.

Only `local` and `prod` environments exist. Setup copies missing `.env`, `.env.local`, and `.env.prod` files without overwriting them. The runner reads `.env` first and then the selected layer. Ambient variables do not override project settings. Community is optional. A public Google Form link enables participation by itself. Add private credentials later to collect results from the linked sheet or Forms API. Community stays hidden when neither a link nor results are available. OpenAI credentials are optional. Put the Cloudflare account and deployment token in the production-only layer. See the [operations guide](doc/operations.md) for exact credential setup and the Cloudflare publishing workflow.

The beta starts with curated Bitcoin and Ethereum milestones, three live Bitcoin context metrics, 23 monitored endpoints, a hypothetical simulator, archived release downloads, and Google Forms aggregation once configured. The observed quantitative chart remains unavailable pending matched workloads and technical review. Expanding to the launch source target, reviewing redistribution terms and validating the public survey remain launch work.

## Read first

- [Product proposal](doc/intakes/The-Crypto-Race-Product-Proposal-2026-12-05.md) covers scope, methodology, sources and acceptance criteria.
- [Product and UI diagrams](doc/intakes/The-Crypto-Race-Diagrams-2026-12-05.md): editable Mermaid diagrams of the application, UI, wizard, update cycle and trust boundaries.

The proposal and diagrams are the original planning inputs. The beta and operations guide describe the current implementation.

## Non-negotiable application boundary

The public website is a responsive **static frontend only**. It contains the current published state, historical observations, forecasts, source references, methodology and aggregate community results as public static assets. Anyone may read or download these public data files. No public application API, persistent application server, custom authentication, visitor-facing database or visitor-triggered AI processing is required.

All ordinary interactions (tabs, charts, filters, theme, countdown and simulator) execute locally in the browser. They do not submit data to our system. **Google Forms is the sole public input channel** for opinions, feedback and research links. Do not add custom contact forms, comment systems, audio uploads or hidden submission endpoints. A modern invitation links to the actual Google Form; its native styling is outside our control.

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

The Race and Explore share one chart workspace. Observed history opens with detailed controls collapsed. Classical and AI-only scenarios provide qualitative assessments because there is no comparable attack date. The quantum scenarios model illustrative resource trajectories. Their rates are assumptions, and published roadmap targets are annotated separately. The defense plan controls a separate migration trajectory. The blockchain overview compares individual mechanisms and protection stages. All calculations run in the browser. Defenses follows the selected network, Community shows daily opinion trends, and Evidence gives original citations and archived snapshots. The site opens in dark mode and remembers a visitor’s theme choice. The countdown displays the next scheduled update, with the last successful publication in its details.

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
- [ ] The inline simulator runs locally and labels all hypothetical inputs and outcomes.
- [ ] Countdown and published manifest agree with configurable schedule; failed run preserves last good data.
- [ ] Cloudflare free-plan entitlements and actual rules are verified; no paid features enabled.
- [ ] Cache and security settings preserve normal access, public downloads and fresh releases.
- [ ] Source licensing, privacy, retention and scientific validation reviewed before public launch.

## Open decisions

The exact hosting product, cache rules, free rate-limiting entitlement, deployment credentials and source integrations require implementation-time verification. Scientific crossover models need validation against compatible research and hardware data. Google Forms supports account-level rather than person-level deduplication; its real-time submission restrictions remain limited. No security guarantee or universal blockchain attack probability is implied.
