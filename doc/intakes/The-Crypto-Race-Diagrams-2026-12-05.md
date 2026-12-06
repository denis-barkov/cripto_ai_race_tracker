# The Crypto Race — Product and UI diagrams

**Date:** 2026-12-05 · Companion to the product proposal · Proposed design, not implementation specification

Each diagram is editable Mermaid source. Render in a Mermaid-compatible Markdown viewer (e.g. GitHub). The public application is one static page with optional in-page tabs and a single guided wizard; the only external submission channel is Google Forms.

## 1. Whole application and trust boundaries

```mermaid
flowchart LR
  subgraph External[External services]
    S[Research feeds, APIs and repositories]
    G[Google Forms]
    P[(Private Google response sheet)]
    G --> P
  end
  subgraph Private[Private scheduled processing - no public endpoint]
    T[Configurable schedule]
    C[Collect and normalize evidence]
    M[Deduplicate and moderate survey]
    A[AI extraction and explanation]
    V[Validate and calculate]
    T --> C
    T --> M
    C --> A --> V
    M --> V
  end
  S --> C
  P --> M
  subgraph Public[Public static release]
    J[Current state and manifest]
    H[History, forecasts and corrections]
    E[Sources, methods and aggregates]
    W[Single-page frontend]
    J --> W
    H --> W
    E --> W
  end
  V -->|Validated public data only| J
  V --> H
  V --> E
  W --> F[Cloudflare edge cache and free protections]
  F --> U[Visitor browser]
  U -->|Only external submission| G
  U --> L[Local wizard, filters and theme]
```

Public data is intentionally downloadable. The private runner is not a visitor-facing backend. Credentials, raw survey responses, participant identifiers and moderation records must never enter the public release.

## 2. One-page UI map

```mermaid
flowchart TD
  H[Sticky header: brand, anchors, theme, update countdown]
  H --> R[Hero: The Race]
  R --> O[Observed history - default]
  R --> F[Future scenarios - alternate tab]
  O --> X[Current verdict, today marker and evidence milestones]
  F --> Y[Conditional trajectories and crossover ranges]
  R --> W[Explore your scenario - open wizard]
  R --> N[What changed since last update]
  N --> D[Blockchain defenses]
  D --> B[Bitcoin default]
  D --> E[Ethereum and other supported networks]
  D --> K[Expandable network and market context]
  D --> C[Community pulse]
  C --> Q[30-second Google Form link]
  C --> A[Expandable trends and contributor statistics]
  C --> I[Evidence and intelligence]
  I --> S[Expandable sources, calculations, corrections and downloads]
  I --> Z[Footer: independence, privacy and limitations]
```

The diagram is a navigation hierarchy, not a requirement to display every child simultaneously. Desktop: wide chart and compact verdict beside it when space allows. Mobile: stack verdict and chart, use compact sticky navigation and full-width wizard steps. Preserve scroll position when changing local tabs. No separate page per blockchain or calculator is necessary.

## 3. Observed race versus future scenarios

```mermaid
flowchart LR
  A[Recorded snapshots since launch] --> B[Latest verified observation]
  B --> C[Observed mode: solid history]
  B --> D[Scenario mode: faint history]
  D --> E[Gradual progress]
  D --> F[Reference assumptions]
  D --> G[Rapid progress]
  E --> H{Comparable constraints met?}
  F --> H
  G --> H
  H -->|Yes| I[Conditional crossover range]
  H -->|No| J[Not reached in horizon]
  H -->|Missing evidence| K[Not estimable]
  B --> L[Archive forecast with its assumptions]
  L --> M[Compare later observations without rewriting history]
```

The two lines use comparable units for a specific network and attack model: demonstrated capability versus resources required under deployed protection. A crossover of one resource is not proof of practical attack. Show remaining constraints, uncertainty and evidence dates. Never blend votes into technical measurements. Planned defenses belong to scenarios until deployed. In observed mode, future lines may appear faint and dashed beyond today; in scenario mode they become prominent. No fabricated pre-launch history.

## 4. Guided scenario wizard

```mermaid
flowchart TD
  A[Open wizard] --> B[1. Select network and attack lens]
  B --> C[2. Choose hardware progress]
  C --> D[3. Choose algorithmic resource improvement]
  D --> E[4. Choose defense activation and adoption]
  E --> F[5. Visual result and assumptions]
  F --> G{Explore further?}
  G -->|Adjust| C
  G -->|Advanced controls| H[Compatible units, reliability, runtime and migration]
  H --> F
  G -->|Reset| B
  G -->|Close| I[Return to unchanged observed race]
```

Back, reset and close are available throughout. All calculations and scenario state stay in the browser. No form submission, analytics write or AI call is required. Defaults derive from the current validated dataset; assumptions are visibly hypothetical. Missing or incompatible inputs produce an explicit unavailable result rather than a fabricated crossover.

## 5. Scheduled publication and countdown

```mermaid
flowchart TD
  A[Schedule due - default every 12 hours] --> B[Collect changed sources and survey responses]
  B --> C[Normalize, deduplicate and validate]
  C --> D[Calculate indicators and prepare aggregates]
  D --> E{Release checks pass?}
  E -->|Yes| F[Append dated snapshot and forecast]
  F --> G[Publish coherent static release and manifest]
  G --> H[Browser detects new release]
  H --> I[Animate changed values and refresh countdown]
  E -->|No| J[Keep last good release]
  J --> K[Show stale or awaiting update state]
  I --> A
  K --> A
```

Schedule is configurable (e.g. 1, 3, 6, 12 or 24 hours). The manifest supplies last successful publication, next scheduled run and dataset version. At zero the browser shows awaiting update, not a false success. Refresh the small manifest conservatively; load large historical files only on demand. Keep unchanged observations and explicit gaps. Corrections are append-only with a reason.

## 6. Community participation and moderation

```mermaid
flowchart TD
  A[Visitor chooses Share your opinion] --> B[Google Form: three short questions]
  B --> C[Verified Google account and private response]
  C --> D[Scheduled processing with private stable account ID]
  D --> E{Abuse rules and validation}
  E -->|Valid| F[Latest valid response per account per UTC day]
  E -->|Flagged| G[Quarantine or review]
  G --> H[Temporary exclusion if justified]
  H --> I[Expiry and return to eligibility]
  I --> E
  F --> J[Aggregate opinions and participation counts]
  J --> K[Public community dashboard]
  F --> L[Optional opt-in nickname and active-day recognition]
  L --> K
```

Multiple submissions do not create multiple votes. A new day permits a new opinion. Count accounts rather than verified humans. Recognition rewards active days, not volume. Publish only safe aggregate counts and opted-in display information. Google Forms does not expose a custom real-time per-user ban system; temporary exclusions affect published statistics, not necessarily the ability to submit. AI cannot exclude users because of their opinions.

## 7. Public edge and caching boundary

```mermaid
flowchart LR
  U[Visitor or automated client] --> C[Cloudflare free-plan edge]
  C --> R{Applicable security rule}
  R -->|Allowed| K{Cached static asset?}
  R -->|Challenge or block| X[Edge response]
  K -->|Hit| U
  K -->|Miss| O[Static hosting origin]
  O --> K
  U -->|Survey link| G[Google Forms - separate provider]
```

Conceptual flow only. Actual rule order and available free features depend on Cloudflare product and plan. Cache immutable versioned assets aggressively; keep the release manifest short-lived or revalidated. Public data cannot be made confidential or guaranteed unscrapable. Cloudflare rules on our domain do not protect the external Google Form. See companion README for launch checks.
