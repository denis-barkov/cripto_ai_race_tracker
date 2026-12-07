# AI vs Blockchain — Live Monitor

**Can blockchains evolve fast enough to withstand emerging cryptographic threats?**

The Crypto Race follows AI, quantum computing, and blockchain security, with Bitcoin as the flagship and Ethereum as a second lens. Compare published research, follow developments in post-quantum protection, and change the assumptions in the interactive simulator. The observatory separates demonstrated results, published estimates, and hypothetical scenarios.

![The Crypto Race, showing the Bitcoin outlook and the limits of today’s evidence](doc/observatory.png)

An independent educational project by **Denis Barkov**. For corrections, ideas, or collaboration, use the creator’s contact link on the site when available. The site does not provide investment recommendations. [Scientific methodology](doc/methodology.md) · [MIT license](LICENSE) · [Inter font license](site/static/fonts/OFL-Inter.txt)

## Run locally · 1.0.1v

Use Node.js 24.22 or another version supported by the pinned Cloudflare CLI (`^22.23.0`, `^24.22.0`, or `^26.12.0`). The browser application uses Vite, standard HTML, CSS, JavaScript, and Canvas. The same audited static files are served through the Cloudflare runtime locally and prepared for Cloudflare Pages Direct Upload. A private Node.js runner handles all collection, OpenAI calls, and release creation.

```sh
make setup
make cron
make preview
```

Open `http://127.0.0.1:4173`. Restart the preview after rebuilding. `make demo` switches the local bundle to synthetic history and survey results. A production build only accepts live releases. `make check`, `make test`, and `make test-browser` verify the build, calculation and publishing behavior, and Chrome journeys respectively. Successful Chrome checks replace previous PNGs in the Git-ignored `.local/screenshots/` folder. Use `RACE_SCREENSHOTS=0` to leave the screenshots untouched.

Only `local` and `prod` exist. The runner loads ignored `.env` and then the selected `.env.<environment>`. `make setup` creates missing files from tracked examples without overwriting existing files. Public links are optional. OpenAI, Google, and Cloudflare credentials stay private. The feed monitor and reviewed launch model work without Google or OpenAI. Source-backed automated extraction requires `OPENAI_API_KEY`. See the [operations guide](doc/operations.md) for prices, configuration, scheduler, and deployment commands.

The public production site is [crypto-race.pages.dev](https://crypto-race.pages.dev/). Google Analytics runs there through Google Tag Manager. See the [Pages deployment and verification commands](doc/operations.md#cloudflare-pages-deployment) and [analytics configuration](doc/operations.md#google-analytics).

The monitor checks 20 public feeds and three Mempool.space endpoints. The published Bitcoin context metrics are USD price, block height, and pending transactions. Scientific chart defaults use reviewed circuit estimates and IBM roadmap targets. Compatible demonstrated hardware data and measured migration rates remain unavailable. Source-backed Luna extracts appear separately from reviewed observations and model parameters. The default schedule is 00:00 and 12:00 UTC.

## Read first

- [Product proposal](doc/intakes/The-Crypto-Race-Product-Proposal-2026-12-05.md) covers scope, methodology, sources and acceptance criteria.
- [Product and UI diagrams](doc/intakes/The-Crypto-Race-Diagrams-2026-12-05.md): editable Mermaid diagrams of the application, UI, wizard, update cycle and trust boundaries.

The proposal and diagrams are the original planning inputs. The beta and operations guide describe the current implementation.

## Non-negotiable application boundary

The public website is a responsive **static frontend only**. It contains the current published state, historical observations, forecasts, source references, methodology and aggregate community results as public static assets. Anyone may read or download these public data files. No public application API, persistent application server, custom authentication, visitor-facing database or visitor-triggered AI processing is required.

All ordinary interactions (tabs, charts, filters, theme, countdown and simulator) execute locally in the browser. They do not submit data to our system. **Google Forms is the sole public input channel** for opinions, feedback and research links. Do not add custom contact forms, comment systems, audio uploads or hidden submission endpoints. A modern invitation links to the actual Google Form; its native styling is outside our control.

A private scheduled runner is the only project-controlled processing layer. It retrieves public sources and private survey responses, validates data, calculates indicators, can use AI to extract source-backed evidence, and publishes a new static release. Default cadence: every 12 hours UTC, configurable through `UPDATE_CADENCE_HOURS`. The runner has no visitor-facing endpoint.

## Public versus private data

| Public static assets | Private processing only |
|---|---|
| Current verified observations and release manifest | API keys and deployment credentials |
| Historical observations, forecasts and correction log | Raw Google Form responses and verified emails |
| Normalized evidence, source links and methodology | Stable account hashes and moderation records |
| Aggregate community results and opted-in recognition | Raw comments, private source payloads and processing logs |

Public does not mean unlicensed: publish normalized facts, permitted excerpts and links, not full copyrighted source content. Never publish secrets, personal identifiers or raw survey data even in a repository, build artifact, source map or debugging file. Public snapshots are intentionally reusable subject to their applicable licenses. Use small-cell suppression and consent for recognition.

## User experience

The live site opens on the quantum roadmap chart with simulator controls at the top of the workspace. **What’s happened** is a dated timeline of published lab results, attack estimates, and upgrade plans. All four future scenarios share a calendar and chart layout. Auto-fit Crossover is selected by default. Choose a fixed 10, 25, 50 or 100-year timeline to compare scenarios over the same period. Silicon starts with an illustrative 10% annual growth and Silicon + AI adds an optional 1,000× shortcut. The quantum pair uses published roadmap targets and hypothetical growth. Verified, workload-matched lab results appear in What’s happened when the next snapshot includes them. Each view has one main guide, and Share the forecast exports the selected chart and defense milestones, with the current assumptions in the prepared post. Defenses follows the selected network, Community shows daily opinion trends, and Evidence gives original citations and archived snapshots. The site opens in dark mode and remembers a visitor’s theme choice. The site shows the last publication during manual operation and a countdown once automated updates are enabled.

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

The Pages project uses the Cloudflare-assigned hostname. Cloudflare-hosted scheduling is planned separately from the static website. A custom domain and zone-specific controls are optional future configuration. Scientific crossover models need validation against compatible research and hardware data. Google Forms supports account-level rather than person-level deduplication; its real-time submission restrictions remain limited. No security guarantee or universal blockchain attack probability is implied.
