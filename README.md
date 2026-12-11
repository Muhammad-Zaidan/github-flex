# GitHub Flex

**Your GitHub, worth flexing.** Enter any GitHub username and get a rank plus an aesthetic stats card that's ready to share. You can also put two developers head-to-head in Battle mode.

**Live:** https://muhammad-zaidan.github.io/github-flex/

![GitHub Flex](public/og.png)

## Features

- **Rank** from C to S+ with a score out of 100 and a title such as *Streak Demon*, *Star Collector* or *Commit Machine*
- **Stats:** contributions over the last year, stars, followers, repos, forks, and longest and current streak
- **Contribution heatmap** for the last 53 weeks, top languages and top repos
- **Battle mode:** two users compared across 7 categories, with a winner and the final score
- **3 formats:** Story 9:16 (1080×1920), Post 4:5 (1080×1350) and Wide 16:9 (1600×900)
- **4 themes:** Aurora, Ember, Mint and Mono
- **Sharing:** download a PNG, use the native share sheet on mobile (desktop copies the image), post to 𝕏, or copy the link
- **Shareable URLs** that open the same card, e.g. `?u=torvalds&f=story&t=ember` or `?u=torvalds&vs=gaearon`
- **English / Bahasa Indonesia,** picked from the browser language with a toggle in the header
- Works for organizations, brand-new accounts and accounts with 1,000+ repos

## How the rank works

Each stat goes through an exponential curve, so the first stars count more than the thousandth, and then gets a weight:

| Stat | Weight | Half-score at |
| --- | --- | --- |
| Contributions (last year) | 3 | 400 |
| Stars (own repos, no forks) | 2.5 | 60 |
| Followers | 1.5 | 30 |
| Longest streak | 1 | 14 days |
| Own repos | 1 | 15 |
| Account age | 0.5 | 4 years |

When contribution data isn't available (organizations, or the contributions API is down), those rows are left out rather than counted as zero.

Tiers: S+ ≥ 92 · S ≥ 82 · A+ ≥ 70 · A ≥ 57 · B+ ≥ 43 · B ≥ 28 · C.

## Data and limits

- Profile and repos come from the public **GitHub REST API**. No token is needed, but GitHub allows only 60 requests per hour per visitor IP, and one lookup uses 2–4 of them. Visitors who hit the limit can paste their own token (no scopes needed). It's stored only in their browser and raises the limit to 5,000 per hour.
- The contribution calendar comes from [github-contributions-api](https://github.com/grubersjoe/github-contributions-api). It only counts public contributions.
- For accounts with more than 100 repos, stars are summed from the top 100 starred repos plus the most recent ones, and the site shows a note saying so.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (streaks, rank, battle, parsing)
npm run build    # production build in dist/
```

Stack: React 18 + Vite 5, `html-to-image` for PNG export, self-hosted Inter and JetBrains Mono (so exported images always use the right fonts), and Vitest.

## Deploy

Every push to `main` runs the tests, builds the site, publishes `dist/` to the `gh-pages` branch, and then checks that the live site is serving the new build (`.github/workflows/deploy.yml`). GitHub Pages serves the `gh-pages` branch.

`.github/workflows/e2e-live.yml` runs a browser smoke test against real GitHub data, both weekly and on demand (Actions → Live E2E → Run workflow).
