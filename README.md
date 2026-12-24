# GIFT City Radar

Static website (HTML, CSS and JavaScript) about GIFT City investment products. It is built to be hosted on GitHub Pages, with no build step.

Current state: "coming soon" page only. GitHub Pages is not switched on and no domain is connected.

## Folder layout

| Path | Purpose |
|---|---|
| `index.html` | Home page, currently "coming soon" |
| `404.html` | Shown for a wrong address |
| `assets/css/`, `assets/img/` | Styles and images |
| `assets/js/config.js` | Public settings |
| `assets/js/data.js` | Loads a dataset for a page (not used yet) |
| `data/` | Public JSON exported from Google Sheets |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

New pages go in the top folder, for example `funds.html`.

## How Google Sheets data reaches the site

1. The Google Sheets stay private.
2. An export (planned, using Apps Script) copies only the approved columns into JSON files in `data/`.
3. Pages read those files with `loadData()`.

Do not share the working Sheets publicly or link the site to them directly. A visitor could then open every tab, including contact details.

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
3. Choose branch `main` and folder `/ (root)`, then **Save**.
4. Under **Custom domain**, enter `www.YOUR-DOMAIN`, then **Save**. GitHub adds a file named `CNAME` to this repository. Do not delete it.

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
