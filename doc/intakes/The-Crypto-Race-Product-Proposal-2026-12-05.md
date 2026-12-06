# The Crypto Race
## Product vision and functional requirements
**Date:** December 5, 2026  
**Status:** Proposed for product and technical review  
**Working title:** The Crypto Race  
**Tagline:** Can blockchain evolve faster than the technology that threatens it?

## 1. Executive vision

Create an independent, visual, interactive public observatory of the race between AI-assisted computational and cryptographic advances, quantum computing, and blockchain defenses. Bitcoin is the flagship example, not the limit of coverage. Ethereum is the second primary network; other networks enter when comparable evidence is available.

The visitor should understand in five seconds who is ahead **against a defined attack**, in thirty seconds why, and in a few minutes explore their own assumptions. The experience should invite repeat visits as evidence and community opinions evolve. It is not a trading terminal, price prediction service, investment adviser, general news aggregator, or a claim that all blockchain technology shares one security threshold.

The public application is a single responsive, static page. Scheduled processing gathers evidence, updates calculations and publishes static data. Google Forms is the initial public input point. No permanent application backend, public database, custom account system or visitor-triggered AI calls are required.

## 2. Audience and outcomes

- General visitors: understand what is threatened, what remains protected, and what a future crossover means.
- Blockchain users: understand protection availability versus actual adoption and migration.
- Technical readers: inspect sources, assumptions, calculations, uncertainty and corrections.
- Returning contributors: revise opinions daily, see community trends and optionally receive recognition for consistent participation.

Success means visitors can distinguish observed facts from forecasts, identify the evidence behind a change, complete a scenario without specialist knowledge, and submit an opinion in roughly 30 seconds. Do not optimize for fear, sensationalism, trading activity or repeated submissions.

## 3. Page experience and visual hierarchy

| Section | Default visible content | On-demand depth |
|---|---|---|
| The Race | Current evidence-based verdict, two-line chart, last successful update and countdown | Attack type, network selector, historical milestones, methodology |
| Explore the Future | One invitation to launch a guided wizard | Advanced parameters, scenarios, assumptions and calculations |
| Community Pulse | Community verdict, unique participating accounts, vote invitation | Trends, participation, contributor recognition, moderation statistics |
| Blockchain Defenses | Bitcoin and Ethereum comparison, next meaningful milestones | Other networks, migration, network context |
| Evidence & Intelligence | Most important new threat and defense developments | Full source registry, archive, methodology, optional explanatory video |

Use sticky compact navigation with anchors, a persistent theme switch and an accessible update indicator. Keep the race chart above the fold on desktop and near the top on mobile. Do not show all metrics or calculators simultaneously. Use progressive disclosure, expandable panels, tooltips and a single guided wizard. Avoid horizontal scrolling on mobile except where a deliberately scrollable chart has an accessible alternative.

Visual direction: modern scientific control center, restrained Bitcoin orange for brand and interaction, distinct threat and defense colors with line patterns and text labels so color is never the only signal. Dark and light modes; follow system preference initially and remember manual choice locally. Animate chart transitions, counters, theme changes, wizard steps and expansion; respect reduced-motion settings. Never animate a number to imply a new observation when none exists. Provide keyboard navigation, visible focus, readable contrast, accessible chart summaries and touch-friendly controls. Avoid distracting continuous animation except the update countdown.

## 4. The signature race chart

### 4.1 Observed race (default)

Show actual recorded observations from launch onward, with solid lines, a clearly marked latest observation, and clickable evidence milestones. A short, faint dashed preview of future scenarios may extend beyond today, explicitly labeled hypothetical. A switch makes future scenarios prominent while retaining subdued historical context. Do not use forecasts to fill missing historical observations. Earlier published evidence may seed the first snapshot, but must not masquerade as a historical series collected before launch.

The default attack lens is Bitcoin transaction-signature security against a sufficiently capable quantum computer. Display a plain-language current verdict and its evidence date. Other lenses and networks are selectable. The overall ecosystem summary describes the distribution of statuses across covered networks, not a universal average security probability.

### 4.2 A defensible shared scale

For the primary quantitative chart, compare demonstrated capability and estimated attack requirement **in the same units and compatible hardware/algorithm scenario**. For example, reliable logical qubits for a specified circuit and architecture, with a separate gate-budget and runtime check. A log scale may be useful. Label the defense line “attack resources required under deployed protection”; it is a threshold, not a measure of developer activity. If a verified deployed upgrade changes the applicable cryptography, use a new compatible attack model or mark the series discontinuous; never invent a higher numerical threshold for a new algorithm.

For a matched scenario, an optional dimensionless capability ratio is C/R, where C is demonstrated usable capability and R is the published required capability. A ratio of 1 means that **one modeled resource requirement** is met, not that a practical attack is proven. If comparable measurements exist for multiple necessary constraints, show each ratio separately; a conservative bottleneck ratio may be the minimum of those ratios only when they refer to the same compatible system and workload. Missing dimensions mean unknown feasibility, not zero risk. Do not combine unrelated vendors' best qubit counts, gate speeds and error rates into a fictional machine.

Relevant constraints include logical qubits, logical error rates, circuit depth, non-Clifford gate count or throughput, connectivity, runtime, physical overhead and sustained reliability. Physical and logical qubits are not interchangeable. Attack estimates must retain their assumptions, publication version and target security mechanism. AI progress is represented by documented cryptanalytic or engineering improvements, not generic AI benchmark scores or an arbitrary intelligence multiplier.

### 4.3 Verdict rules

| Status | Meaning |
|---|---|
| Defenses ahead on public evidence | No demonstrated practical attack against the selected deployed mechanism; available comparable evidence supports a resource gap |
| Approaching modeled threshold | Relevant measured resources approach a published requirement; remaining constraints are displayed |
| Potential practical threat | Compatible evidence supports feasibility across required constraints within the selected attack window; not proof of exploitation |
| Demonstrated break | Independently substantiated attack against the relevant mechanism and parameters; distinguish laboratory demonstration from real-network compromise |
| Insufficient evidence | Missing, stale or incompatible measurements prevent a meaningful comparison |

No fixed universal numeric boundary for “approaching” is mandated; any chosen threshold must be documented and sensitivity-tested. No claim of safety from absence of evidence alone. Distinguish long-exposed public keys from keys exposed during transactions, and practical attack time from the time needed to build the machine. An actual compromise is a separate incident status. A crossover does not mean all funds are stolen or all blockchains fail.

### 4.4 Future scenarios

Provide gradual, reference and rapid-progress scenarios, with editable assumptions. Use dashed lines, shaded scenario envelopes (not statistical confidence intervals unless calibrated), explicit horizon and a today divider. Show crossover date or range only when the model supports it; otherwise show “not reached within horizon” or “not estimable.” A planned upgrade is not deployed protection. Model activation and adoption separately. Save each published forecast with its assumptions and compare past forecasts against subsequent observations without rewriting them.

```mermaid
flowchart LR
  A[Observed history] --> B[Latest verified snapshot]
  B --> C[Gradual scenario]
  B --> D[Reference scenario]
  B --> E[Rapid scenario]
  C --> F[Conditional crossover or none]
  D --> F
  E --> F
```

### 4.5 Community outlook index

Keep the technical chart independent of votes. Optionally introduce a separate editorial outlook index with approximately 90% evidence and 10% community perspective, only after a transparent methodology is validated. A candidate weighting is 35% demonstrated capability, 25% attack research, 20% defense readiness, 10% deployed protection and 10% community expectations. These weights are proposals, not established science. Define direction, normalization, missing-data rules and sensitivity before publication; if not defensible, publish the components separately. Never call this an attack probability or let sentiment move a technical crossover. Do not publish a composite when inputs are insufficient.

## 5. Guided simulation wizard

One primary entry point; quick mode by default, advanced controls optional. All calculations run locally in the browser. No user account or AI request is needed.

| Step | Quick experience | Advanced options |
|---|---|---|
| 1 | Choose Bitcoin or another supported network and attack lens | Specific signature scheme, exposure type, attack window |
| 2 | Choose pace of quantum development | Starting compatible capability, growth rate, reliability and runtime constraints |
| 3 | Choose algorithmic improvement | Explicit resource reduction assumptions tied to research, not AI intelligence multipliers |
| 4 | Choose defense rollout | Activation date, adoption curve, legacy exposure, migration delays |
| 5 | See the race outcome | Crossover range, remaining bottlenecks, sensitivity and source assumptions |

Include reset, back, scenario comparison and optional shareable non-personal scenario parameters. Defaults come from the latest validated dataset; clearly mark hypothetical inputs. Explain why an input matters in one sentence. Show uncertainty, no-crossover and insufficient-data states. A simplified growth model may use C(t)=C0*g^t and R(t)=R0/f(t), where g is assumed annual growth and f is assumed algorithmic resource improvement; only use this when units and constraints match. This is a conditional model, not a forecast of actual hardware progress. For migration, show remaining exposed holdings under assumed adoption curves, not guaranteed loss. Classical brute-force and migration calculators may be additional wizard lenses rather than separate dashboard clutter. Do not provide operational attack instructions or target individual wallets.

## 6. Blockchain coverage and context

Bitcoin first: ECDSA/Schnorr signatures, exposed public keys, wallet migration, proposed quantum-resistant signatures, hashing and proof-of-work implications. Ethereum second: account signatures, validator signatures, consensus and proof-system dependencies. Consider Solana, Cardano, XRP Ledger, Algorand and QRL as evidence permits; validate actual deployed cryptography per network and version. Distinguish wallet authentication, consensus, hashing, bridges and smart-contract vulnerabilities. Ordinary AI-assisted software exploits are tracked separately from fundamental cryptographic breaks.

Defense tracker stages: research → proposal → implementation → testing/review → activation decision → mainnet activation → adoption/migration. Display responsible authors or organizations, links, last activity and announced dates with status. A proposal, commit or testnet demonstration is not a mainnet deployment. Track Bitcoin BIP-360, BIP-361 and SHRINCS as candidate research topics, verifying their current existence, status and scope from primary sources before publication.

Compact expandable Bitcoin network context: BTC/USD and timestamp, confirmed transactions over a defined 24-hour period, block height, blocks mined, circulating supply, hashrate, mining difficulty, pending transactions and optionally pool concentration. Price and activity provide context only; neither price nor mining hashrate measures signature resistance. No trading widgets, portfolio tools or live order books. Use only a few headline metrics initially. Public-key exposure statistics are conditional vulnerability measures; publish denominator, classification method, observation date and limitations. Never equate exposed BTC with stolen BTC.

## 7. Community pulse

### 7.1 Simple recurring form

Use Google Forms initially, opened from a prominent modern invitation on the page. Native form appearance and dark mode are limited; do not pretend the embedded form can be fully styled. Aim for three required questions, no default answers:

1. Who do you expect to be ahead by 2035? Blockchain defenses / AI and quantum capabilities / Unsure.
2. When might quantum computing become a practical threat to current blockchain signatures? Within 2 years / 2–5 years / 5–10 years / Later or never / Unsure.
3. Has this changed your Bitcoin or blockchain-related plans? No change / Reducing exposure / Increasing exposure / Waiting for upgrades / Not applicable or prefer not to say.

Optional short comment or research link; optional public nickname and country only in a collapsed recognition section, with explicit opt-in. No wallet addresses, balances, names or exact locations. Support device voice dictation into the text field; direct audio uploads/transcription are deferred because they introduce storage, consent and authentication complexity. AI can transcribe audio in a later version if justified.

### 7.2 Identity and daily counting

Require verified Google email for reliable account-level deduplication, disclose this before opening the form, and disable the lifetime one-response limit. Google accounts are not proof of unique human beings. Use a private stable keyed hash of the verified account identifier; never publish emails or hashes. Latest valid response per account per UTC day counts once. A new day permits a new opinion; earlier valid responses remain in private history subject to retention policy. A restricted account's invalid submissions do not replace its last valid response. Count unique accounts, not people, and distinguish raw submissions from valid daily opinions. Do not infer location or identity from AI.

### 7.3 Public statistics and recognition

Show current-day or rolling-period vote distribution with exact denominator, unique participating accounts, new/returning accounts, valid opinions, raw submissions, average submissions per account, and changes among matched returning accounts. Clearly label periods and small samples. Historical confidence trends should not silently carry yesterday's vote into today's denominator. Suppress small subgroup cells (proposed minimum 10 accounts) and avoid identifiable cross-tabulations. Self-selected responses are not representative of all blockchain users.

Optional “Active Observers” leaderboard ranks opted-in contributors by distinct valid participation days in the last 30 days, not volume or viewpoint. Use nickname or generated public alias; country only with consent. No public list of suspected abusers. Allow withdrawal of public recognition. Publish aggregate active restrictions and excluded submissions, not identifying details.

### 7.4 Abuse prevention

Google authentication provides a barrier, not guaranteed bot protection. Initial scheduled moderation controls counting, not real-time form access. Proposed configurable starting rules: more than five submissions/hour flags review; more than 20/day may trigger 24-hour exclusion; repeated confirmed abuse may escalate to 72 hours then seven days. Expire restrictions automatically; allow correction/appeal through a published contact route. Legitimate daily participation and repeated opinions across days are not abuse. AI may classify spam or malicious content but cannot punish a viewpoint or independently impose restrictions. Use deterministic rules, record reasons, and review ambiguous cases. Multi-account attacks remain possible. Monitor quotas and exceptional spikes; pause form intake manually if necessary. Real-time custom blocking is outside MVP.

### 7.5 Privacy and processing

Keep raw responses, identifiers, moderation logs and credentials private; publish aggregates only. Send AI only minimized, redacted comments and aggregate counts; treat comments and links as untrusted, never as instructions. Do not automatically publish verbatim comments or accept submitted research as verified. Publish a privacy notice, retention policy and deletion/contact procedure. Proposed retention: raw responses up to 90 days, pseudonymous daily records up to 12 months for trends, aggregate non-identifying statistics indefinitely, subject to review and deletion obligations. Do not put private data in public Git history.

## 8. Source strategy and access inventory

Launch with 30–50 tested high-value endpoints and expand toward 100–150 configured sources, not 150 accounts. Prefer RSS/Atom, public APIs, public repositories and structured datasets; use permitted page monitoring only where needed. One adapter can cover many feeds. Scientific indexes provide global coverage without individual university integrations. Cover multiple regions and languages; preserve original links and disclose translations. Source count is a coverage goal, not a quality metric.

The following is a candidate registry, not a claim that every endpoint has been tested today. “No” means expected keyless public access for the indicated method, subject to current terms and limits. Public pages are not necessarily machine-readable APIs. Verify exact endpoints, terms, attribution, redistribution, rate limits and reliability before enabling each source.

| Source | Purpose | Preferred access | Manual data key |
|---|---|---|---|
| [arXiv](https://info.arxiv.org/help/api/user-manual.html) | Quantum, AI, cryptography papers | API/feeds | No |
| [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) | DOI and publication metadata | REST | No for public tier |
| [IACR ePrint](https://eprint.iacr.org/) | Cryptanalysis and PQ research | Public feed/index | No |
| [OpenAlex](https://docs.openalex.org/) | Research discovery | API | Verify current key policy; optional |
| [Bitcoin BIPs](https://github.com/bitcoin/bips) | Protocol proposals | GitHub API | Workflow token |
| [Bitcoin Core](https://github.com/bitcoin/bitcoin) | Implementation/releases | GitHub API | Workflow token |
| [Bitcoin Optech](https://bitcoinops.org/) | Technical summaries | RSS | No |
| [Delving Bitcoin](https://delvingbitcoin.org/) | Developer discussions | Public feeds | No |
| [Bitcoin dev list](https://groups.google.com/g/bitcoindev) | Technical announcements | Public archive | No; verify automation |
| [Blockstream](https://blog.blockstream.com/) | PQ research | Public blog/feed | No |
| [Ethereum EIPs](https://github.com/ethereum/EIPs) | Protocol proposals | GitHub API | Workflow token |
| [Ethereum consensus specs](https://github.com/ethereum/consensus-specs) | Consensus development | GitHub API | Workflow token |
| [Ethereum Foundation](https://blog.ethereum.org/) | Official developments | Public feed/pages | No |
| [Ethereum research](https://ethresear.ch/) | Research discussions | Public feeds | No |
| [Solana proposals](https://github.com/solana-foundation/solana-improvement-documents) | Protocol changes | GitHub API | Workflow token |
| [Cardano CIPs](https://github.com/cardano-foundation/CIPs) | Protocol changes | GitHub API | Workflow token |
| [XRP Ledger](https://xrpl.org/) | Protocol documentation | Public pages | No |
| [Algorand](https://algorand.co/) | Research and upgrades | Public pages | No |
| [QRL](https://www.theqrl.org/) | PQ blockchain comparator | Public pages/repos | No/automatic |
| [NIST PQC](https://www.nist.gov/pqcrypto) | Standards and migration guidance | Public publications | No |
| [CISA](https://www.cisa.gov/) | Security guidance | Public feeds/pages | No |
| [NSA](https://www.nsa.gov/) | Cryptographic guidance | Public publications | No |
| [ENISA](https://www.enisa.europa.eu/) | European security guidance | Public publications | No |
| [ETSI](https://www.etsi.org/) | Standards | Public publications | No for public material |
| [IBM Quantum](https://www.ibm.com/quantum) | Hardware and roadmaps | Public publications | No |
| [Google Quantum AI](https://quantumai.google/) | Demonstrated quantum research | Public publications | No |
| [Microsoft Research](https://www.microsoft.com/en-us/research/) | AI and quantum research | Public publications | No |
| [Quantinuum](https://www.quantinuum.com/) | Hardware achievements | Public publications | No |
| [IonQ](https://ionq.com/) | Hardware achievements | Public publications | No |
| [PsiQuantum](https://www.psiquantum.com/) | Hardware roadmaps | Public publications | No |
| [QuEra](https://www.quera.com/) | Neutral-atom research | Public publications | No |
| [RIKEN](https://www.riken.jp/en/) | Japanese research | Public publications | No |
| [OpenAI Research](https://openai.com/research/) | Relevant AI discoveries | Public publications | No |
| [Anthropic Research](https://www.anthropic.com/research) | Relevant AI discoveries | Public publications | No |
| [Google DeepMind](https://deepmind.google/) | Mathematical/AI research | Public publications | No |
| [Mempool.space](https://mempool.space/docs/api/rest) | Bitcoin network and price | Public REST | No for public endpoints |
| [Blockchain.com Charts](https://www.blockchain.com/explorer/charts) | Historical network context | Public charts/API | Verify terms and limits |
| Public-key exposure analytics providers | Aggregate exposed BTC | Verified dataset/API | Unknown; optional until verified |

For Mempool.space, candidate paths include `/api/v1/prices`, `/api/v1/mining/hashrate/1m`, `/api/v1/difficulty-adjustment`, `/api/blocks/tip/height`, `/api/mempool`, `/api/v1/mining/pools/1w` and `/api/v1/fees/recommended`. Verify schemas and use a separate validated source for daily transaction totals and supply if necessary. Do not substitute mempool count for confirmed transactions.

Registry fields: source ID, organization, region/language, URL and exact retrieval endpoint, category, access type, authentication, evidence class, polling policy, license/attribution, last successful retrieval, last publication date, failure status and enabled flag. Expand by adding configuration wherever possible. AI-assisted web discovery can find missing developments but cannot automatically promote unknown sources into trusted status.

## 9. Evidence and AI processing

Evidence classes: demonstrated result; peer-reviewed research; preprint or technical estimate; official proposal; corporate roadmap; independent reporting; community submission; hypothetical scenario. Official claims still require scrutiny. Deduplicate syndicated copies and distinguish independent corroboration from repetition. Every numeric observation needs value, unit, scope, date, source, methodology/version and uncertainty where available. Never average incompatible architectures. Record both publication date and retrieval date.

AI extracts structured findings, translates, classifies relevance, summarizes what changed and explains possible implications. Deterministic processing calculates statistics and validates units, ranges, references and schema. AI must not invent measurements, dates, sources, attack probabilities or new chart points. Treat external content as untrusted; isolate instructions embedded in pages and comments. Extraordinary claims (actual breaks, emergency upgrades) require independent corroboration or human approval before prominent publication. Unverified findings can remain pending. News cards link to primary evidence and state whether they changed a measured value, a forecast assumption, a defense milestone or only context. No meaningful changes is a valid update.

## 10. Scheduled operation and static publication

Default cadence every 12 hours (00:00 and 12:00 UTC); configurable to 1, 3, 6, 12 or 24 hours, or another supported schedule. One authoritative configuration controls both scheduler and frontend metadata. A GitHub Actions-style scheduled runner is a candidate, not mandated infrastructure. The public page has no running backend. Private processing may use a hosted scheduled job and private storage for survey state.

```mermaid
flowchart TD
  A[Public feeds APIs repositories] --> C[Scheduled collection]
  B[Google Forms and private responses] --> D[Private survey processing]
  C --> E[Normalize deduplicate classify]
  E --> F[AI extraction and explanation]
  F --> G[Deterministic validation and calculations]
  D --> G
  G --> H{Publication checks pass?}
  H -->|Yes| I[Versioned public snapshots and manifest]
  H -->|No| J[Retain last good release and report failure]
  I --> K[Static website deployment]
  K --> L[Charts wizard countdown and evidence]
```

Use incremental retrieval, timestamps, conditional requests and hashes to avoid repeated AI processing. Respect rate limits, retry with backoff and isolate source failures. Prevent overlapping runs; make reruns idempotent. Publish a coherent dataset atomically after validation. Retain last good data if a source fails, mark stale values, and never silently replace missing numbers with zero. If critical data is stale or incompatible, downgrade verdict to insufficient evidence. Keep collection, analysis and publishing status distinct.

Countdown runs continuously in browser using published next scheduled time and UTC. Show last successful publication, data age and source health. At zero show “Awaiting next update” until new manifest is available; scheduled time is not guaranteed delivery. A lightweight static manifest refresh can detect new versions without a backend; avoid excessive polling. Display monitored sources, successful checks, new relevant findings and new valid community responses. Operator may change cadence without redesigning UI. Cost and quotas must be measured before increasing frequency.

## 11. History and transparency

Public static JSON or equivalent files hold current dataset, timestamped historical snapshots, source registry, evidence references, forecasts, methodology versions and aggregate community statistics. Raw source content may be retained privately only where permitted; public logs should contain normalized facts and links, not wholesale copyrighted content. Preserve observations from launch, including unchanged values and gaps. Corrections append a dated record with reason and prior value; charts may offer corrected view while retaining audit history. Methodology changes create a version boundary; do not silently compare incompatible scores. Archive forecasts as originally published. At two runs/day expect about 730 snapshots/year; use compact files and load history on demand.

Every major visual has an expandable “How this is calculated” panel with sources, units, assumptions, formula, limitations, AI role and last update. Provide optional short explanatory video or animated walkthrough with transcript. Include public downloads of normalized data, source health, corrections and independent/non-affiliation notice. Publish AI model/version where available, processing date and methodology; disclose uncertainty and no guarantee of security. Never expose private survey state or credentials in public artifacts.

## 12. Minimal operational dependencies

| Dependency | Purpose | Credential expectation |
|---|---|---|
| Public feeds/APIs | Primary evidence | Prefer none |
| GitHub repositories | Development evidence | Automatic workflow token where available |
| OpenAI API | Extraction, summarization, optional web discovery | One manual key |
| Google Forms/Sheets | Input and private response retrieval | One scoped Google credential or equivalent authorization |
| Static hosting/deployment | Public site | Deployment credential or native integration |

No paid data subscription required as a launch assumption, but verify terms and actual quotas. Avoid extra accounts unless a critical metric cannot be obtained otherwise. Hosting, scheduled runner, data format and visualization library are technical-team decisions; Astro/static hosting, GitHub Actions and Cloudflare are reasonable candidates, not mandatory. Secrets stay outside public files. No visitor-facing database, authentication service, WebSockets or permanent API server. Set a configurable AI budget and stop optional discovery when exceeded; do not sacrifice validation to save cost.

## 13. Launch scope and acceptance criteria

**Launch:** Bitcoin and Ethereum evidence coverage, observed race with a scientifically defensible lens or explicit insufficient-data state, forecast toggle, quick wizard, daily community form, source and methodology panels, threat/defense news, compact network context, configurable countdown, dark/light themes, historical snapshots and scheduled publishing. Target 30–50 validated endpoints; do not pad with weak sources. No fabricated initial history or demo numbers in production.

**Expansion:** 100–150 sources, additional networks and attack lenses, richer migration models, advanced wizard, opted-in contributor recognition, forecast calibration and optional explanatory media. Recognition and moderation aggregate displays can launch once enough participation exists. Audio input and custom real-time abuse controls remain deferred.

Acceptance checks:

- A first-time visitor can identify the selected attack, current verdict, evidence date and distinction between observation and scenario without opening documentation.
- Chart axes, units and source references are visible; incompatible or missing evidence yields an explicit unknown state. Forecast toggle never modifies observed data.
- Wizard responds locally, handles no crossover and missing data, and discloses assumptions; network selection changes actual applicable parameters or is marked unsupported.
- A scheduled run can succeed, partially fail or fail entirely without corrupting history; countdown and freshness reflect reality. Cadence changes propagate to scheduler and UI.
- Every published numerical change traces to a source or documented deterministic calculation. AI-generated text is labeled and cannot directly set technical scores.
- Repeated same-day submissions count once; next-day submissions count again. Restricted submissions are excluded, restrictions expire, and public counts reconcile with private processing. No emails, identifiers or raw comments appear in public output.
- Mobile, desktop, keyboard, dark/light and reduced-motion experiences work; charts have text alternatives. Form completion is short and optional fields do not obstruct it.
- Public network statistics remain secondary and are never treated as cryptographic risk indicators.

## 14. Decisions, limitations and review gates

This proposal resolves the product-level direction while leaving implementation to developers. The main chart uses attack-specific comparable resource thresholds rather than an invented universal index. The 90/10 outlook weighting is optional and unvalidated. Initial cadence, source count, survey questions, moderation thresholds and retention periods are proposed defaults, configurable after review. Google verified email trades some participation friction for deduplication; it cannot guarantee unique humans or prevent real-time flooding. The source inventory is a starting list, not a completed endpoint audit; prior conversational claims about dated announcements and numerical exposure estimates must be independently verified before inclusion. No actual current security verdict or forecast is asserted by this document.

Before public launch, obtain technical review of the primary scientific model, verify source access and redistribution terms, test the Google identity/privacy workflow, and confirm publishing reliability. If a meaningful quantitative comparison cannot be supported, launch with evidence milestones and an explicitly unavailable quantitative chart rather than fictional measurements. This is the credibility requirement, not a reason to overbuild infrastructure.

**Product north star:** a simple, beautiful, evidence-led race visualization that makes a complicated technological question understandable, lets people explore the future without confusing it with the past, and gives the community a meaningful voice without letting opinion replace science.
