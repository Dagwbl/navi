# Navi

A personal start page with search, shortcuts and a live daylight display. Plain HTML, CSS and JavaScript. Local development needs no build. Navi serves its own icons and fonts. Cloudflare can add analytics on the public domain.

Run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000). Run `npm test` for the Node.js tests.

Vercel runs `npm run build` and serves `dist/`. Each release uses a content-based directory for styles, scripts, images and data, so a returning browser can safely reuse cached files. To preview the production build locally, run `npm run build` with Node.js 22 or newer, then `python3 -m http.server 8000 --directory dist`.

## Search

- Press `/` to focus search. Use Alt/Option + 1–5 in the search box to switch modes.
- Hover over the engine chevron, or click, tap or press Enter on the engine button. Choosing an engine runs your query and remembers the choice. With an empty query, it just selects the engine. Campus starts with Queen’s University and includes UAlberta categories. Press Enter to use it, or pick another engine under **Search once with** for one query.
- Type at least two characters to find a shortcut. Click a match or use ↑ or ↓ and Enter. Escape dismisses the list.
- **Recent** holds up to ten searches on this device. **Filters** supports searches with an empty main field.

## Customize

Open the gear beside **Filters**. **Page** controls the theme, header, clock, location, new tabs and search history. The clock, date, sunrise and sunset follow the selected location, initially Kingston, Ontario. Location access is requested only when you choose **Use my location**.

Spotlight fills the screen and changes daily. Compact keeps the photo in the header. Use the information button for photo credits or the arrow for another photo. The production endpoint reads Microsoft’s Canadian Desktop Spotlight feed. Static previews and feed failures use a small list of Microsoft photo URLs. Images load directly from Microsoft without sending your saved location. Choose **Minimal** to skip photo loading on startup.

Click a group heading or open **Shortcuts** to edit, move or add links and groups. Use a letter or emoji for a custom icon. Blank icons fall back to the first letter or keep an existing site logo.

Customizations live in browser storage for this site. Use **Save to GitHub** to review the public defaults and create a draft PR. The optional shortcuts checkbox includes your current links. Sign in with GitHub, review the settings, then create the draft PR. Merging updates defaults in `data/settings.json`. Existing visitors keep their saved preferences and shortcuts. Export a JSON backup of your shortcuts before clearing site data or changing browsers. **Restore defaults** discards local shortcut edits and uses the bundled list again.

## GitHub App configuration

On the production deployment, set the sensitive `GITHUB_OAUTH` environment variable to a JSON object with `clientId` and `clientSecret` from the private Navi Settings GitHub App. Set the callback to `https://navi.jinpeng.cv/api/github`. Install the app on Dagwbl/navi with write access to Contents and Pull requests.

## Project defaults

- [data/navigation.json](data/navigation.json) contains the public shortcuts. Keep private URLs out of it. Icons can also be filenames in `assets/icons/`.
- [js/search.js](js/search.js) defines modes and search engines.
- [js/preferences.js](js/preferences.js) sets the default location.

Font — Mona Sans, [SIL Open Font License](assets/fonts/LICENSE).

The Spotlight search field, menus and dialogs use the [Liquid Glass refraction map](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/controls/glass/refractionMap.ts) by Bilal Abdullah Gürşen ([MIT](js/vendor/liquid-glass/LICENSE)), vendored with TypeScript annotations removed. Browsers without SVG backdrop filter support retain the frosted field.
