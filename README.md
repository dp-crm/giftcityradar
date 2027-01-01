# GIFT City Radar

Static website about GIFT City investment products, for GitHub Pages. No libraries: `node build.js` writes the finished pages into `docs/`.

## Folder layout

| Path | Purpose |
|---|---|
| `site.json` | Site address, operator name, ARN, contact email, and `live` |
| `data/` | Public JSON exported from the Google Sheets. Do not edit by hand |
| `src/funds.js`, `src/guides.js` | Words for the fund pages and guides |
| `src/aif.js` | AIFs: words for the documented ones, their pages, and the full list |
| `src/static.js`, `src/home.js`, `src/extra.js` | Lists, rates, tools and plain pages; the home page; Compare, Fund houses and Glossary |
| `src/css/base.css` | The SIF Radar design in navy and gold. `site.css` and `home.css` add what is special here |
| `src/js/` | Page behaviour |
| `src/trust.js` | Where each fact came from, the † mark, and the words for missing data |
| `src/risks.js` | Main risks of each fund and the index it is compared with. A fund page cannot be built without an entry here |
| `src/record.js`, `src/corrections.json` | Data status and Corrections pages. Add every mistake that is fixed to `corrections.json`, newest first |
| `src/find.js`, `src/facts.js` | Find My Fund, Is GIFT City right for me, the cost table and new fund offers. `facts.js` turns the sheet's wording into months and percentages, and holds the countries a fund refuses |
| `src/offers.json` | First offers of retail funds: fund name as in the sheet, opening day, closing day (leave empty if not published), and the source. The page works out open or closed by itself |
| `src/sw.js`, `src/app/` | Keeps pages on the visitor's device so that they open at once and offline, and the app icons. `build.js` writes `version.json` with a code for every file; a saved page is dropped when its code changes |
| `src/links.js` | Highlighted links inside sentences: which topic, fund or bank name opens which page. First mention only, at most 12 a page. Explain a topic in full on that one page and link to it from the others |
| `docs/` | The finished site. Written by `build.js`, never edited |
| `apps-script/Export.gs` | Script to paste into the Google Sheet |
| `scripts/` | Data update and its checks |

`live` is `false` in `site.json`, which keeps search engines away. Set it to `true` on launch day and run `node build.js`.

## Connect the Google Sheets

The sheets stay private. `Export.gs` hands out only the approved columns, and a GitHub Action rebuilds the site at 1:00 AM India time.

1. Open the "Gift city Scheme" sheet, then **Extensions > Apps Script**. Delete what is there, paste `apps-script/Export.gs`, and save.
2. Open **Project Settings > Script Properties**. Add `NAV_SHEET_ID` with the ID of the NAV history sheet (the long text between `/d/` and `/edit` in its address).
3. Click **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Allow the permission and copy the web address.
4. In this repository, open **Settings > Secrets and variables > Actions > New repository secret**. Name it `SHEET_EXPORT_URL` and paste the address.
5. Open **Actions > Update site from the sheets > Run workflow** to test it.

The update stops and changes nothing if a tab is empty, a count drops by more than 20%, a rate looks impossible, or an email, phone number or sheet ID appears.

Deposit rates come from two places: sheet rows whose "Source type" starts with "Bank's own", and `data/deposits-other.json`, kept by hand for banks whose rates reached us from a private source. The site marks each of those rates with †, asks the reader to double check with the bank, and never names the source. Once the sheet has a bank's own rates, they replace the private ones by themselves. A new retail fund joins the list by itself. It gets its own page once its words are added in `src/funds.js`.

AIFs come from the same "Investment Schemes" tab. A row is sent only when its Structure is AIF and the column "IFSCA registration no." holds a number that is also in the "Fund Management Entities" tab. That column fills itself by matching the name, so type the number only when it stays empty. Terms such as the minimum are sent only when they come from the fund house, a bank or a distributor's own papers. Rows based on a third-party list show the name, category, number and date. An AIF gets its own page once its words are added in `src/aif.js`. The build stops if a fund named there leaves the sheet.

## Calculate returns and ranks in the sheet

`apps-script/Returns.gs` fills the "Return and ranking" sheet every night. These figures stay in the sheet and are not shown on the site.

1. In the same Apps Script project, click **+ > Script**, name it `Returns`, paste `apps-script/Returns.gs`, and save.
2. In **Project Settings > Script Properties**, add `RETURN_SHEET_ID` with the ID of the "Return and ranking" sheet.
3. Choose `setUpDailyReturns` at the top, click **Run**, and allow the permission. It fills the sheet once and sets the nightly run.

Rules used: returns over one year are per year. Rolling return is the average of every such period on record, with at least five needed. India-focused and global funds are ranked apart, and groups of fewer than four are not ranked.

## What runs when (India time)

| Time | Job | Where |
|---|---|---|
| 11:13 PM daily | NAVs and the RBI dollar rate go into the sheets | Claude scheduled task |
| About 12:20 AM daily | Returns and ranks | Apps Script |
| About 1:00 AM daily | Site data and pages | GitHub Action |
| Monday 2:17 PM | Bank deposit rates | Claude scheduled task |

## Before launch

- [x] Operating company, in `site.json` (`operator`). The footer, About and Terms say that it does not distribute GIFT City products.
- [x] Contact email, in `site.json` (`email`)
- [ ] Chartered accountant reads the tax guide and the tax lines on fund pages
- [ ] Legal view on the IFSCA advertisement rules for naming funds
- [ ] Domain bought and connected (below)
- [ ] Google Sheets connected (above)
- [ ] `live` set to `true`

## Connect the domain

Replace `YOUR-DOMAIN` below with the exact domain bought. Follow this order: adding DNS records before GitHub knows the domain can let someone else claim it.

### 1. Verify the domain (recommended)

1. In GitHub, click your profile picture, then **Settings > Pages > Add a domain**.
2. Enter `YOUR-DOMAIN`. GitHub shows a TXT record.
3. Add that TXT record at the registrar, wait for it to go live, then click **Verify**. Keep the record permanently.

### 2. Switch on Pages

GitHub Pages needs a public repository on GitHub Free. A private repository needs GitHub Pro or a higher plan. The website itself is public in both cases.

1. In this repository, open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Choose branch `main` and folder `/docs`, then **Save**.
4. Under **Custom domain**, enter `www.YOUR-DOMAIN`, then **Save**. GitHub adds a file named `CNAME` to `docs/`. `build.js` keeps it.

### 3. Add these DNS records at the registrar

Remove any existing parking or forwarding records for `@` and `www` first. Leave MX and other TXT records alone.

| Type | Host / Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `dp-crm.github.io` |

Use the default TTL. The CNAME value has no `https://` and no repository name. Do not add a wildcard (`*`) record.

Optional, for IPv6:

| Type | Host / Name | Value |
|---|---|---|
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |

### 4. Turn on HTTPS

DNS can take up to 24 hours. When **Settings > Pages** shows the DNS check has passed, tick **Enforce HTTPS**. That option can also take up to 24 hours to appear. `YOUR-DOMAIN` then redirects to `www.YOUR-DOMAIN`.

To check from the Mac Terminal:

```sh
dig YOUR-DOMAIN +noall +answer -t A
dig www.YOUR-DOMAIN +noall +answer
```

If Pages is ever switched off, remove these DNS records the same day, so nobody else can use the domain.

Source: [GitHub's custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## Never commit

Sheet IDs, API keys, client or lead data, contact names, emails or phone numbers. Deleting a file later does not remove it from the repository history.

## Lists, market numbers and news

- `data/managers.json`, `data/news.json` and `data/market.json` come from the sheets once the current `apps-script/Export.gs` is deployed with the script property `NEWS_SHEET_ID`. Until then the saved files are used.
- Each manager's website comes from the Website column of the "Fund Management Entities" tab. A manager with an empty cell shows "No website found".
- `data/banks.json` (type and home country) and `data/insurers.json` are kept by hand.
- News: only rows with Status "Publish" reach the site. A row with something missing stops the nightly update and nothing changes.
- Pages are built in `src/market.js`.

## NAV history and fund size

- `data/nav-history.json` holds every published NAV by Scheme ID. The nightly run adds the newest NAV of each plan. Once the current `apps-script/Export.gs` is deployed, it also adds days that were written late. Old days are never dropped, and a NAV more than 25% away from the one before it is left out and named in the run's log.
- `data/nav-classes.json` holds the NAVs of classes that have no Scheme ID yet, by their exact name in the NAV sheet ("Fund name - Class").
- `data/benchmarks.json` holds the index each plan is compared with, whose index it is, and the link (`src/bench.js`). Rows marked probable, internal, to confirm or not confirmed never leave the sheet. Index values are licensed, so only names are shown.
- Nothing from the Factsheet Master sheet goes on the site.
- The nightly run refreshes these two files once the current `apps-script/Export.gs` is deployed. Until then the saved copies stay.
- `src/nav.js` draws the NAV part of a fund page. A line appears from 10 days of NAV.
- `src/size.js` holds fund sizes, kept by hand. Only the size of the GIFT City fund itself goes in, with its date and paper. Never the size of the bigger fund underneath.
