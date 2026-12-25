# hb-luxury-home

## IndexNow

`a7d48de1fa54c43fd34c3b820cc08711.txt` at the repo root is the IndexNow key (GitHub Pages serves it at https://hbvacationhome.com/a7d48de1fa54c43fd34c3b820cc08711.txt). After a push is live, submit new or changed URLs (Bing, Yandex and others; Bing also feeds ChatGPT search and Copilot):

```
scripts/indexnow-submit https://hbvacationhome.com/blog/some-post/   # just these URLs
scripts/indexnow-submit                                             # sitemap URLs with lastmod in the last 7 days
scripts/indexnow-submit --days 14
scripts/indexnow-submit --dry-run
```

200 or 202 means accepted. Needs Node, no packages.

## URL rule for new posts

Don't put the year in a new post's URL (use `/blog/christmas-lights-near-huntington-beach/`, not `...-2026/`). Keep the year in the title and content and refresh the same page each year, so links and rankings carry over. GitHub Pages can't do server-side 301 redirects, so a year-stamped URL starts from zero every year.

## Direct booking inquiries

There is no form backend on GitHub Pages. The Book direct flow opens a `mailto:` to the address in `assets/site.js` (`INQUIRY_EMAIL`). That address is the repository owner's commit email; confirm it before relying on inquiries in production. The site still does not take payment.

## Footer rule for new posts

Don't add new posts to the footer. Its "Local guides" list is six year-round guides plus "All local guides". A new post goes on `/blog/` as a `.guide-row` at the top of its topic section (thumbnail: `cwebp -resize 320 0` into `img/320/`), in `sitemap.xml`, and in links from related posts.
