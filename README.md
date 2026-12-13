# xxt3ny

The page at blueboop.is-a.dev/xxt3ny.

- `site.json` holds everything on the page: names, bio, badges, connections, widgets, stickers, colours, banner, tab title and icon, and the fallback Spotify song.
- `app.js` shows live Discord data (avatar, decoration, status, banner, Spotify) through [Lanyard](https://github.com/Phineas/lanyard) and synced lyrics from [lrclib](https://lrclib.net). The Discord account must be in the Lanyard Discord server for live data to work.
- `editor.js` opens from "designed by hail codax!". Edits preview in your own browser, and **publish** writes `site.json` back to this repo with a GitHub token you paste in (it stays in your browser, never in the site).
- The old version of the site is kept on the `backup-before-rebuild` branch.
