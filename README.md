# Personal website starter — Swiss editorial minimalism

Astro + Markdown. Source Serif 4 + Chivo Mono. Forest-green links and otherwise neutral typography.
Includes a local visual design studio. The published website remains static, with no editor, database, or client-side JavaScript required.

## Write and publish from a browser

After the first deployment, open [the content editor](https://danilodjor.github.io/edit/). Sign in with GitHub and grant Pages CMS access to `danilodjor/danilodjor.github.io`. Open the repository's default branch.

- Choose **Posts and notes** to write a blog post or short note. Choose a format, add a title and write the body. Both formats appear under **Notes**.
- Choose **Papers and talks** to add a publication. Fill in the authors, year, venue, abstract, BibTeX and available links. Select its Work section, upload a teaser, and select **Feature on homepage** if desired.
- Save with **Draft** enabled to keep an entry off the website. Turn **Draft** off and save to publish through GitHub Actions. With a public repository, saved drafts are visible in the repository.
- To revise an entry, reopen it in the same collection and save. Existing filenames determine public URLs. Design studio text, category and image overrides take priority over source values. Reset an existing override in the designer to use the CMS value again.

Pages CMS writes Markdown and JSON files to the repository. You can also edit these files directly on GitHub. [Pages CMS setup guide](https://pagescms.org/docs/quick-start/)

You can open `preview.html` directly from this folder for a standalone, noninteractive homepage preview. It is a snapshot; the working website is generated from `src/`.

## 1. Run locally

You need Node.js 22.23.4+ (Node.js 24 recommended).

```bash
npm install
npm run dev
```

Open http://localhost:4321 and begin editing. The site reloads on every save.

### Edit visually, without code

Open **http://localhost:4321/designer/**, or click **Design this page** on any local page. Use the port printed by Astro if 4321 is already in use. The studio is available while `npm run dev` is running.

1. Choose a page and click an element in the preview. The **Elements** list lets you select whole sections, nested groups, and deleted elements.
2. Use the right panel to edit text and links, colors, font size, font family, alignment, borders, corners, and spacing. Select a parent group to style or move a whole section.
3. Use **Earlier / Later**, or drag one sibling onto another in the list, to reorder elements within their group. **Delete element** removes it from the page; select its dimmed row and choose **Restore element** to bring it back.
4. Use **Site style** for the whole website’s palette, body font, and content width. Header and footer changes apply to every page. Other element changes apply only to the selected page, including work items that also appear on other pages.
5. Check **Desktop / Tablet / Mobile** and **Preview**, then click **Save changes** (⌘/Ctrl S).

**Saving writes to `src/data/design.json` in this project.** The renderer applies those edits to both local pages and the HTML produced by `npm run build`. Commit that file along with your source and publish normally to update the live website. Saving in the studio does not deploy your website.

Undo and redo are available for the current session (⌘/Ctrl Z and ⌘/Ctrl Shift Z when not typing into a field). Each element and the site style have reset controls. Unsaved edits are backed up in browser storage when available, with an explicit **Restore draft** option after reopening. **Export design / Import** provides portable JSON backups of the edits; it does not export or replace the website source. Importing is undoable and requires Save to persist.

The editor and its write API exist only on the local development server. They are excluded from production builds and `npm run preview`. The API rejects nonlocal connections and stale saves from another window.

The studio covers everyday visual and copy changes. Use the browser content editor for posts, notes, papers and teaser images. Metadata, RSS content, and the original data files are separate from visual copy overrides. After major structural changes to the source, review existing design overrides: unlabelled nested elements use their original position within their group as their identity. To return completely to the source design, replace `src/data/design.json` with:

```json
{ "version": 1, "theme": {}, "shared": { "elements": {}, "orders": {} }, "pages": {} }
```

Run `npm test` to check the design renderer, validation, and local save API.

### Choose fonts by name

Every page uses Source Serif 4 for headings and Chivo Mono for body text by default. Select an element and open **Typography → Font**, or use **Site style → Body font** to change the body face across pages. Both selectors include 12 sans-serif, 12 serif, and 13 monospace faces, each with a live specimen.

The specimen uses text from the selected element and includes a designer credit linked to the family’s specimen. To try an editorial combination on this site, select Fahkwang for the name, Castoro for body text, and Fragment Mono for project dates. Saved fonts from the earlier library appear as a previous selection when you edit the element that uses them.

Fonts load from Google Fonts as you select them, so an internet connection is needed to see the actual faces. The specimen reports loading failures and offers a retry. Published pages request the base fonts plus their selected body, shared, and page fonts; they do not download the entire catalog. Existing saved selections and exported backups remain compatible, including the previous Arial option. The font catalog and supported weights live in `src/designer/fonts.mjs`; requests follow the [Google Fonts CSS API](https://developers.google.com/fonts/docs/css2).

Production check:

```bash
npm run build
npm run preview
```

`npm install` will generate `package-lock.json`; commit this file to Git for reproducible builds.

## 2. What to edit

| I want to change | Edit this |
|---|---|
| Everyday visual edits, copy, hiding or reordering elements | Local `/designer/` → Save changes |
| Name, introduction, about, social links, contact, now page | `src/data/site.ts` |
| Projects, publications, research | Use **Papers and talks** in the browser content editor or add a JSON file to `src/content/papers/`. To move one between Conferences, Workshops, Talks, and Other work, select the entry in the designer on the Work page and change **Work section**. |
| Publication detail pages | Choose the publication in the designer to edit its authors, abstract, or BibTeX. Select **Project website**, **GitHub**, or **arXiv** and enter a **Link destination**. A blank destination hides that link from visitors. Source content lives in `src/content/papers/`. |
| Paper teaser images | In the designer, select a paper’s image slot, choose a PNG, JPEG, or WebP, add alt text, and save. Featured papers share the image on the homepage and Work page. Keep `src/data/teasers/` with `src/data/design.json` when backing up or publishing the project. |
| Write a blog post | Add a `.md` file to `src/content/blog/` |
| Colors, type size, spacing | `src/styles/global.css` (start with `:root`, `.masthead`, `.intro`, `.section-block`) |
| Header / footer | `src/components/Header.astro` and `Footer.astro` |
| Domain, canonical URL | `astro.config.mjs` |
| CV PDF | Put `cv.pdf` in `public/`, then set `cvUrl: '/cv.pdf'` in `site.ts` |
| Portrait on the combined Home and About page | Replace `src/assets/profile-photo.png` |

## 3. Write a new note

Copy `src/content/blog/example.md`, rename it e.g. `on-good-questions.md`, and edit:

```md
---
title: "On good questions"
description: "A short reflection on asking better questions."
pubDate: 2026-11-23
tags: ["AI", "ideas"]
draft: false
---

Your text starts here.

Write in **Markdown**. Use ## subheadings, links, blockquotes, and code blocks.
```

The file name becomes the URL:
`https://danilodjor.github.io/notes/on-good-questions/`

- `draft: true`: shows locally in `npm run dev`, not on the public website.
- `draft: false`: appears automatically on the homepage, on `/notes/`, and in `/rss.xml`.
- Posts are ordered newest-first by `pubDate`.
- The XML sitemap updates automatically.

## 4. Publish to the existing GitHub Pages site

Run `npm run publish:github` from this project for the first deployment. The command uses the GitHub CLI, Git and rsync. It checks out the existing default branch in a temporary folder, commits the replacement as a normal update and watches the Pages deployment. An interrupted migration can be retried with the same command. Once migrated, the repository is the source of truth for future edits.

GitHub Actions builds changes to the repository’s default branch and publishes the generated site at [danilodjor.github.io](https://danilodjor.github.io/). For future visual design changes, work in a clone of the repository, pull recent browser edits first, and commit and push your designer changes.

## 6. Could I instead host on ETH?

Yes, if your ETH organizational unit supports personal or Webhosting accounts. ETH's old central `n.ethz.ch` personal homepage service was scheduled for decommissioning on 15 December 2025; replacement staff Webhosting is documented through ETH IT Shop. Department-specific pages can differ, so confirm with your D-BAUG / PRS IT coordinator. A static Astro `dist/` folder can usually be served by a standard web server, but eligibility, custom domains, SSL, and permitted personal/commercial use should be confirmed with ETH first.

For a personal domain you will keep after changing institutions, GitHub Pages is simpler and more portable. Your personal domain remains yours as long as you renew registration.

## 7. Design choices

This version deliberately uses **no monogram, logo, oversized name, numbered sections, decorative symbols, marketing taglines, cards, or transitions**. The name appears in the header, the navigation is larger than in the original starter, and the homepage fits substantially more information above the fold. Body and section headings are smaller. A simple two-font system and forest-green links provide the only visual identity. To change spacing across pages, adjust `--section-gap` and `--row-padding` in `src/styles/global.css`. The mobile values live in the same file.

## 8. Notes on quality

- Accessible headings, responsive layout, keyboard focus, and reduced-motion support.
- The entire site is built into static HTML, CSS, and XML: no user database or server-side code.
- Blog draft files are excluded from the production HTML, page routes, RSS, and sitemap.
- Google Fonts are loaded from Google's CDN. You can change or remove them; fallback fonts are in CSS.
- The starter intentionally avoids tracking scripts and analytics.
- Do not publish unpublished research, private data, or logos you lack permission to use.
