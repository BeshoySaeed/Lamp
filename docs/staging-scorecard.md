# Vesper staging scorecard

## Test scope

The assessment used an isolated local production deployment on Windows with Next.js 16.5.3, Node 24.14.1, and a dedicated PostgreSQL database. There was no configured hosted staging target in the workspace. The regular storefront database was outside the test. The test catalog contained **500 published lamps and 20 archived lamps**, eight categories, 14 collections, and sample Journal content. It included a mix of stock levels, parts rules, optional photos, and preview settings. Catalog fixtures reused the project’s image assets, so this run gives stronger evidence about rendering and search at catalog scale than about a real catalog’s image transfer costs.

This scorecard covers discovery through add-to-bag. The staging load test was read-only. Checkout and reviews are deferred, and production readiness for taking orders remains a separate release decision.

## Findings fixed during the test

| Finding | Change | Retest |
| --- | --- | --- |
| Shop displayed all 56 page links in one row. The document extended beyond the viewport at 320, 390, 768, and 1440 px. | Bound pagination to the first and last pages and nearby pages. Allow the controls to wrap. | Shop fit at all four widths with the comparison open. Navigating to page 2 and page 56 passed at 390 and 1440 px. |
| The visible “Photo unavailable” text was inside a link with a different accessible name. Axe reported two serious accessible-name mismatches on Shop. | Put the photo status outside the overlay link and preserve the link’s product name. | The same Shop scans reported zero findings. |

## Accessibility evidence

The follow-up completed 20 WCAG-tagged axe scans at 390 and 1440 px, including Shop comparison and the open header search dialog. There were zero reported violations. Another 12 checks at 320 and 768 px found no page-level overflow on Home, Shop, a product page, Search, Studio, or Room Preview. Keyboard checks verified the skip link, focus on the search field, Escape returning focus to the trigger, and navigation to the last catalog page.

These are automated scans and selected keyboard checks. Manual screen-reader journeys and physical iOS and Android devices are still needed for the full accessibility and mobile sign-offs.

## Page performance

Lighthouse 13.9.1 ran in Chromium mobile emulation with simulated throttling. Shop and Search were remeasured after the fixes. The other rows use the baseline run. Ranges show the observed results where a page was measured twice.

| Page | Performance / 100 | LCP | CLS |
| --- | ---: | ---: | ---: |
| Home | 99 | 2.09 s | 0 |
| Shop | 99 | 0.84–0.85 s | 0 |
| Product | 100 | 0.91 s | 0 |
| Search | 99 | 1.89 s | 0 |
| Lamp Studio | 98–100 | 0.85–0.89 s | 0 |
| Room Preview | 100 | 1.21–1.28 s | 0 |

All six routes met the local lab thresholds of 95+ Lighthouse performance, LCP at or below 2.5 s, and CLS at or below 0.1. Field INP, hosted network latency, and a catalog of distinct production photos were outside this run.

## Search under load

The repeatable workload used nine suggestion queries and three results-page queries. It checked exact ranking for selected lamp, collection and guide names, material and category matches, empty states, and exclusion of archived lamps. Each phase ran for roughly 12 seconds. Request times include receipt of the full response over loopback.

| Concurrent workers | Requests | Requests/s | Suggestions p95 | Results page p95 | Failures |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,342 | 111.8 | 9.8 ms | 17.6 ms | 0 |
| 10 | 1,527 | 126.7 | 84.6 ms | 125.1 ms | 0 |
| 30 | 1,125 | 92.9 | 415.0 ms | 488.7 ms | 0 |

All **3,994** follow-up requests passed their HTTP and content checks. At 30 workers, a separate mobile browser also ran 12 typed searches. Time from input to the matching link being rendered was **477 ms at p50** and **608 ms at p95**, including the app’s debounce. The baseline at 30 workers recorded 261 ms for suggestion p95 and 307 ms for results-page p95. The two runs show variability at peak concurrency. Hosted capacity and long-running traffic remain unverified.

### Search index optimization retest

The production build now caches normalized search entries for published lamps, populated collections, room scenes, and Journal entries. Searches normalize the query once and reuse the index. Admin edits invalidate the relevant cache. The benchmark retained the same 500-lamp staging catalog, query mix, and 1, 10, and 30-worker phases.

| Peak metric at 30 workers | Previous follow-up | After optimization |
| --- | ---: | ---: |
| Requests per second | 92.9 | 123.8 |
| Suggestions API p95 | 415.0 ms | 219.8 ms |
| Results page p95 | 488.7 ms | 626.1 ms |
| Typed input to visible suggestion p95 | 608.4 ms | 541.4 ms |

The optimized burst test passed all **5,303** HTTP requests and content checks. Peak suggestions API p95 fell **47%** against the preceding follow-up and **16%** against the earlier 261 ms baseline. Full results-page p95 rose in the higher-throughput run but stayed within its 1 s gate. The 12-sample browser p95 improved and still exceeded the 500 ms gate.

The optimized build also completed a **70-second run at 30 workers**, with **10,212 requests**, **145.7 requests/s**, and **zero failures**. Suggestions took **164 ms at p95** and **228 ms at p99**. Full results took **575 ms at p95**, with a slower tail of **2.25 s at p99**. The 12 browser measurements taken during that run had a **655 ms** p95. The short and sustained runs both met the suggestions API gate and missed the visible-suggestion gate.

The overnight follow-up lowered the header typing debounce from 180 ms to 120 ms. In the same 70-second, 30-worker local workload, **12,815 requests completed without failures**. Suggestions API p95 was **129.9 ms**, results-page p95 was **413 ms**, and the browser input-to-visible p95 was **468.4 ms** across 12 samples. This run met the 500 ms visible-suggestion target. The hosted network still needs its own check.

Search Lighthouse performance was **98–100**, with LCP **1.77–1.89 s** and CLS **0**. The follow-up browser checks again returned 20 clean axe scans and no page overflow across the measured layouts. Publishing and withdrawing a temporary lamp and Journal guide confirmed that each change appeared in the next request to the warmed index.

## Updated scores

| Audit area | Score or status | Evidence and remaining gate |
| --- | --- | --- |
| Performance | **9/10 for local lab performance** | All six routes met the lab thresholds. The overall score still needs hosted measurements, production imagery, and field Core Web Vitals. |
| Accessibility | **8/10 provisional** | The reported Shop issues were fixed, and the follow-up scans and selected keyboard paths passed. Manual screen-reader journeys remain the gate for 9. |
| UX and discovery, search scope | **Local gates passed on latest run** | Under 30-worker sustained load, API suggestions reached 129.9 ms p95 and displayed header suggestions reached 468.4 ms p95. Hosted timings and field variability remain unverified. |
| Mobile experience | **Layout gate passed** | No page-level horizontal overflow on the six core routes at 320, 390, 768, or 1440 px. Physical mobile Safari and Android Chrome remain unverified. |
| SEO | **100/100 in five sampled Lighthouse SEO audits** | All 563 sitemap URLs in the expanded local catalog passed crawl and canonical checks. Normal catalog pages use distinct canonicals, and filtered variants stay out of the index. Public-domain verification and search indexing remain pending. |
| Scalability | **Local search evidence recorded** | The 500-lamp catalog handled the tested search workload. Sustained hosted load and capacity limits remain unverified. |
| Visual design, brand identity, animations, innovation, code quality, conversion potential | **No score change** | This run did not reassess these areas against their full gates. |
| E-commerce functionality, security, production readiness | **No score change** | This run did not reassess account security, operational readiness, or readiness to take orders. Checkout and reviews remain deferred. |

Repeat the workload on hosted staging. Validate the critical flows with a screen reader and on physical phones before awarding the overall 9/10 scores.

## SEO launch verification

Home, Shop, Forma, a category, and a Journal guide each scored 100/100 in the local Lighthouse SEO category. The crawler checked HTTP status, unique canonical links, metadata, JSON-LD and indexing directives on all 563 sitemap URLs in the expanded catalog and 35 URLs in the workspace catalog. Separate checks covered paginated URLs with tracking or sort parameters, invalid page numbers, and private routes.

In a disposable catalog, admin edits to a product search title and description reached the product page without changing its canonical URL. The Egypt Merchant Center feed returned only a verified product with an actual photo, its EGP price and current availability. The feed remained unavailable in the local checkout sandbox.

The public domain, Search Console ownership and indexing, and Merchant Center approval still need verification with the launch catalog and delivery and return policies. See the [search launch instructions](../README.md#search-launch).

## Evidence files

- [Baseline Lighthouse results](../../../work/vesper-stage-report/lighthouse-summary.json)
- [Baseline search load results](../../../work/vesper-stage-report/search-load.json)
- [Follow-up Shop and Search Lighthouse results](../../../work/vesper-stage-followup/lighthouse-summary.json)
- [Follow-up accessibility and responsive checks](../../../work/vesper-stage-followup/browser-accessibility.json)
- [Follow-up search load results](../../../work/vesper-stage-followup/search-load.json)
- [Optimized search load results](../../../work/vesper-stage-optimized/search-load.json)
- [Optimized 70-second search run](../../../work/vesper-stage-optimized/search-soak.json)
- [Optimized Search Lighthouse results](../../../work/vesper-stage-optimized/lighthouse-summary.json)
- [Optimized accessibility and responsive checks](../../../work/vesper-stage-optimized/browser-accessibility.json)
