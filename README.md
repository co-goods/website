# Co-Goods website

The website for [Co-Goods](https://cogoods.org), an open-innovation research initiative. It is a Next.js site that renders the content in the [content repository](https://github.com/co-goods/content): the journal, the glossary, the wiki, the library, the research records and the docs.

This repository holds the code, the site's own pages and its configuration. The content itself is written in the content repository and mounted here as a submodule.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or later and git. Everything this site depends on is public, so no access has to be granted.

```bash
git clone --recurse-submodules https://github.com/co-goods/website.git
cd website
npm install
echo "NEXT_PUBLIC_DEV_MODE=true" > .env.local
npm run dev
```

Then open <http://localhost:3000>.

Two things in those steps are easy to miss:

- **`--recurse-submodules`** fetches the two submodules the site needs: `content/` (the content) and `grund/` (the design system). If you cloned without it, run `git submodule update --init`.
- **`NEXT_PUBLIC_DEV_MODE=true`** makes every page reachable. Without it only the pages switched on for the public site are shown, and most addresses answer "not found". The switches are in `src/site.config.ts`.

No other setting is needed to look at the site. `.env.example` lists the rest, such as the newsletter signup.

## Test a branch

A change is proposed as a branch and a pull request against `staging`. To look at one on your own computer, once it is pushed:

```bash
git fetch
git switch <branch-name>
git submodule update --init
npm install
npm run dev
```

`git submodule update` matters: a branch can pin a different version of the content, and without that step you would be looking at the new code with the old content.

To go back: `git switch staging`, then `git submodule update` again.

## Use your own copy of the content

To see content that is not committed yet, point the site at a folder that holds a copy of the content repository:

```bash
CONTENT_DIR=~/path/to/content npm run dev
```

The site then reads that folder in place of the `content/` submodule. Nothing is written to it.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site on your computer, reloading as files change |
| `npm run check:content` | Checks the content: every file parses, and every reference that must resolve does. Prints warnings for the editors |
| `npm run build` | Runs the content check, then builds the site for production |
| `npm run start` | Serves a production build |
| `npm run lint` | Runs the linter |

A failed content check stops the build. Its message names the file and the reference at fault.

## How it is put together

| Folder | Holds |
|---|---|
| `content/` | The content repository, as a submodule. Do not edit it here: write in the content repository, then move the pointer |
| `grund/` | The design system, as a submodule |
| `site-pages/` | The site's own pages (home, about, community and so on), written as sections in Markdown |
| `overlays/` | Site-specific sections added to a content page without changing the content file |
| `src/app/` | The routes. One catch-all route renders every content page |
| `src/lib/content/` | How an address maps to a file: the registry of collections, the resolver, the listings |
| `src/components/` | Layouts, one per kind of page, and the sections pages are built from |
| `src/site.config.ts` | What is switched on for the public site, and the site's links |
| `scripts/check-content.mjs` | The content check |

A content file's folder is its address: `content/resources/wiki/network-coordination.md` is served at `/resources/wiki/network-coordination`. The registry in `src/lib/content/collections.ts` lists every collection, its folder, its address and its layout.

## Branches

- **`staging`** is the default branch and where work is merged. Open pull requests against it.
- **`main`** is what [cogoods.org](https://cogoods.org) shows.

Both are protected: changes arrive by pull request.

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md). To contribute research or other content, go to the [content repository](https://github.com/co-goods/content).

## License

The code in this repository is licensed under the **MIT License** - see [`LICENSE`](./LICENSE).

Content is licensed separately: the research and other content (served from the content repository) defaults to **CC BY-SA 4.0**, with per-item and per-media exceptions. Code licensing and content licensing are independent.
