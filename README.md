# Block's Co website

Static site (HTML + CSS, no build step) for the Block's Co Roblox group.

## Put it on GitHub Pages
1. Make a repo (or reuse your own Pages repo) and upload everything in this folder: `index.html`, `style.css`, `.nojekyll` and the `assets/` folder.
2. In the repo: Settings > Pages > Build and deployment > Source: "Deploy from a branch", Branch: `main`, folder `/ (root)`, Save.
3. The site goes live at `https://<username>.github.io/` (for a repo named `<username>.github.io`) or `https://<username>.github.io/<repo>/`.

## Use the free address later (blocksco.eu.org via Cloudflare)
Once eu.org approves the domain and it is added to Cloudflare:
1. Add a file named `CNAME` to this repo containing one line: `blocksco.eu.org`
2. In Cloudflare DNS for blocksco.eu.org, add a CNAME record: name `@` (or `www`), target `<username>.github.io`, proxy off (grey cloud) until GitHub shows the certificate.
3. In GitHub Settings > Pages, enter `blocksco.eu.org` as the custom domain and tick "Enforce HTTPS".
