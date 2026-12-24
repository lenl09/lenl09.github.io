# Luong Ha Tri Nhan’s website

Astro renders the academic profile from Markdown and publishes a static site to GitHub Pages on pushes to `main`.

## Local preview

Run `npm ci` on a fresh checkout, then `npm run dev`. Open the local URL printed by Astro. Changes to Markdown and styles appear in the preview as you save. `npm run build` generates the production site in `dist/`.

## Edit content

All paths in this table are relative to [src/content](src/content). Copy a similar file to add an entry. Remove its file to drop an entry. Keep the two named files for the profile and blog introduction.

| Content | File or folder | How it appears |
| --- | --- | --- |
| Name, portrait, email, links and bio | [profile/len.md](src/content/profile/len.md) | Profile, navigation and footer |
| Expandable interests | [interests/](src/content/interests) | One panel per file on the homepage |
| News | [updates/](src/content/updates) | Newest date first, then ascending `order` |
| Papers | [publications/](src/content/publications) | Home and Research, with the Markdown body as the expandable abstract |
| Courses | [teaching/](src/content/teaching) | Home and Research |
| CV | [cv/](src/content/cv) | One section per file, with the first title as the page heading |
| Blog introduction and feed metadata | [pages/blog.md](src/content/pages/blog.md) | Blog and RSS |
| Articles | [blog/](src/content/blog) | Blog, RSS and tag pages |

For ordered sections, smaller `order` numbers appear first. The default is 100. The filename breaks ties. Article URLs use the title, so changing the title also changes the permalink. Frontmatter fields are checked in [config.ts](src/content/config.ts).

### Add a publication

Save a new file such as `src/content/publications/example.md`. Use the exact spelling from the author list in `highlight`. Omit `url`, `image` or `highlight` when unavailable. Paths starting with `/` refer to files under [public](public).

```markdown
---
order: 5
title: "Paper title"
venue: "Preprint"
authors: ["First Author", "Nhan Luong"]
highlight: "Nhan Luong"
url: "https://example.org/paper"
---

Write the abstract here.
```

### Sushi

[Other interests](src/content/interests/other.md) links to `/sushi/poster.webp`. [SushiViewer](src/components/SushiViewer.astro) turns that link into a dialog when JavaScript runs. The poster remains a normal link without JavaScript. The WebGL renderer loads the base scan and detail layer from [public/sushi](public/sushi) on demand. Keep those files together.

## Layout

[BaseLayout](src/layouts/BaseLayout.astro) renders the navigation and page body using [academic.css](src/modes/academic.css). [Content helpers](src/lib/content.ts) load and sort entries. The homepage and Research page share the [publications](src/components/Publications.astro) and [teaching](src/components/Teaching.astro) components. For a teaching diagram, provide a short description in the optional `imageAlt` field.

The original project used [Astrofy](https://github.com/manuelernestog/astrofy). Its unlisted store and services examples are outside the profile navigation. See [LICENSE](LICENSE).
