# Navi start page: design

Date: 2026-12-26. Status: approved 2026-12-26.

## Intent
Move the blog's navigation page into its own project: a fast personal page,
set as the browser's startup page, combining search and daily shortcuts.

## Decisions
- Website only, no extension (approach A), set as the browser startup page.
- Address: `navi.jinpeng.cv`. Host: Vercel.

## Goals
- Search and every shortcut visible on one page, without the iframe.
- Independent of the blog's theme, header and deploys.
- Adding or changing a shortcut means editing one file and pushing.

## Non-goals
Browser extension, offline support, settings screen, accounts or sync.

## Anti-goals
- Private links in the shortcut file: the repo and site are public.
- Breaking the blog's existing navi page.

## Approaches
- **A. Website only (picked).** Simplest; Ctrl/Cmd+T still opens the browser's own page.
- **B. Website plus a redirect extension.** Also covers new tabs; one more thing to install.
- **C. Website plus an extension with its own copy.** Fastest; needs updating on every computer.

A was picked because a startup page is enough. B can be added later without changing the site.

## Design (proposed)
- **Repo:** reuse `Dagwbl/navi`. Replace the April 2025 port, including `utils/`; it stays in git history.
- **Stack:** plain HTML, CSS and JavaScript. No framework, no build step.
- **Layout:** clock and date, search, then shortcut groups in columns; one column on phones.
- **Sky:** the header plots today's sun over Edmonton, coloured by its real height, in Edmonton's
  own time. The clock uses the device's time.
- **Search:** port Launchpad's modes, engines, advanced filters, recent searches and `/` shortcut.
  Engine usage counts are dropped: Launchpad stored them but never used them. Language and author
  filters use each engine's own syntax. Default to Web mode for first-time visits, then remember the last one used.
  `/` must type normally inside the filter fields (it currently jumps to search).
- **Shortcuts:** `data/navigation.json`, copied from the blog's current `navigation.yaml`.
  Drop Launchpad, which becomes the page itself. Pomodoro, MineSweeper, Bookmarks and
  Friend Links link to their pages on the blog.
- **Opening links:** shortcuts and searches open in a new tab, as today, so the start page stays open.
- **Icons:** stored in the repo, with a letter as fallback; no icon service is contacted.
- **Theme:** follows the system's light or dark setting.
- **If shortcuts fail to load:** search still works and a short message appears.
- **Search engines:** `noindex`, since this is a personal page.

## Deployment
1. Connect the GitHub repo to a Vercel project; pushes to `main` deploy.
2. Add `navi.jinpeng.cv` in Vercel, then create the DNS record it gives in Cloudflare, set to "DNS only".
3. Set the address as the browser's startup page.

## Checks
- Automated tests for query building, engine URLs and shortcut data.
- Browser check at desktop and phone widths, light and dark, before deploying.
- HTTPS and the live page checked after DNS is set.

## Later
Once the new page has proved itself, reduce the blog's navi page to its local items.

## Left to the builder
Visual details, file layout within the stack above, test runner.
