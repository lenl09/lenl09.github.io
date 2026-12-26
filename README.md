# Luong Ha Tri Nhan’s website

Astro renders the academic profile from Markdown and publishes a static site to GitHub Pages on pushes to `main`.

## Local preview

Run `npm ci` on a fresh checkout, then `npm run dev`. Open the local URL printed by Astro. Changes to Markdown and styles appear in the preview as you save. `npm run build` generates the production site in `dist/`.

## Edit content

All paths in this table are relative to [src/content](src/content). Copy a similar file to add an entry. Remove its file to drop an entry. Keep the two named files for the profile and blog introduction.

| Content | File or folder | How it appears |
| --- | --- | --- |
| Name, portrait, email, links and bio | [profile/len.md](src/content/profile/len.md) | Profile, navigation and footer |
| Homepage notice | [pages/notice.md](src/content/pages/notice.md) | Optional message above the profile |
| Expandable interests | [interests/](src/content/interests) | One panel per file on the homepage |
| News | [updates/](src/content/updates) | Newest date first, then ascending `order` |
| Papers | [publications/](src/content/publications) | Home and Research, with the Markdown body as the expandable abstract |
| Courses | [teaching/](src/content/teaching) | Home and Research |
| CV | [cv/](src/content/cv) | One section per file, with the first title as the page heading |
| Blog introduction and feed metadata | [pages/blog.md](src/content/pages/blog.md) | Blog and RSS |
| Articles | [blog/](src/content/blog) | Blog, RSS and tag pages |
| Personal terminal | [folders/](src/content/folders) | One home directory entry and its README per Markdown file |
| Photo gallery | [photography/gallery.yaml](src/content/photography/gallery.yaml) | Print order, collections, shared walls and exhibition labels |

For ordered sections, smaller `order` numbers appear first. The default is 100. The filename breaks ties. Article URLs use the title, so changing the title also changes the permalink. Frontmatter fields are checked in [config.ts](src/content/config.ts).

### Read-only Vim navigation

Keyboard navigation works on the main pages as soon as you start typing. Use `hjkl`, `w`, `b`, `e`, `gg`, `G`, or a count like `5j`. Use `/` to search, then `n` or `N` to repeat. Press `v` or `V` to select characters or lines and `y` to copy. Try `yiw` for one word or `yy` for a line. Enter activates the link or disclosure under the cursor. Type `:help` for more shortcuts.

Press `Esc` for the command bar or type `:` directly. Both `:q!` and `:wq!` minimize the page into sushiOS without writing anything. On touch devices, visit `/terminal/` directly.

### sushiOS

SushiShell opens with a short welcome above `tree ~`. Run `cat ~/.welcome` to read it again or type `?` or `help` for the full guide.

The tree starts in `/home` (`~`). Click a folder or select it with the arrows and press Enter to change directories in the terminal. For example, clicking `pets/`, running `cd pets` and running `open pets` from home all take you to `~/pets`. Use `↑ ..` or `cd ..` to go up. The right and left arrows expand and collapse branches without changing the working directory.

Click `README.md` or run `open README.md` to read it with links and photos in the terminal. Use `cat README.md` for the Markdown source. Press Escape to return to the current directory.

The terminal starts on the waterfront and can be moved and resized freely. The [window manager](src/lib/windows.ts) tiles open apps beside it.

Press `?` in the terminal to see the window shortcuts. The top bar highlights the focused window. On macOS, use Option for Alt and keep Control for Ctrl.

For a tmux-style alternative, press and release `Ctrl+B`. A guide appears for the next key. Use an arrow to focus a window or `Shift+arrow` to move it. Press `O` to switch windows, `Z` to zoom or restore, `M` to minimize, `T` to reset the layout, or `Esc` to cancel.

| Keys | Action |
| --- | --- |
| `Ctrl+D` | Close the focused program or minimize the terminal. |
| `Alt+H/J/K/L` | Focus a tile to the left, below, above or to the right. |
| `Alt+Shift+H/J/K/L` | Swap with the neighboring tile. With two windows, choose a horizontal or vertical split. |
| `Alt+Enter` | Maximize or restore the focused window. |
| `Alt+M` | Minimize the focused window. |
| `Alt+T` | Show all open windows in their default layout. |

Type a command or part of a path, then press Tab to complete it. Use Ctrl+P and Ctrl+N for history, or the up and down arrows outside the tree. Try `help`, `man ls`, `ls -la`, `cd /misc/bin`, `ls | grep -i c`, or `dim`. Run `dim off` to restore the colorful waterfront and `tree /` to browse. Escape dismisses the current view or clears the prompt. To leave sushiOS, run `quit` or click Main site.

Choose Theme in the desktop bar or run `theme` to open the palette picker. Pick a preset, edit a swatch, or enter a hex color. The current theme and the last custom palette are saved in the browser. Run `theme list` to see presets, `theme mocha` to switch, `theme set accent #ff9955` to edit, `theme custom` to recall saved colors, and `theme reset` to return to Waterfront. See the [palette definitions](src/lib/palettes.ts) and [license notices](public/theme-licenses.txt).

The [shell](src/lib/sushiShell.ts) simulates commands and files in memory. History lasts for the current terminal session. Run `node --test` with Node 22.18 or newer to check the filesystem, commands, tiling and keyboard shortcuts.

To add a home folder, copy [pets.md](src/content/folders/pets.md) under a new lowercase filename. The filename without `.md` becomes the directory name. Set `title` for the description, use `order` for its position in the tree, and write the README in Markdown. Choose an icon from [the terminal page](src/pages/terminal.astro) or omit `icon` for the folder icon.

### Photography

In sushiOS, open `photography/` and click `gallery.app`, or run `bash ~/photography/gallery.app` from any folder. Inside `photography/`, you can also use `./gallery.app`, `open gallery.app`, `source gallery.app` or `src gallery.app`. These commands launch the built-in viewer in the simulated shell. The direct preview is `/terminal/?app=gallery`. The app starts maximized. Use the restore button or `Alt+Enter` for a split view.

Use the collection filters to narrow the gallery. Click **Unsorted** to cycle through **Newest**, **Oldest** and back to **Unsorted** (the original gallery order). Both date orders put undated photographs last. Select a print with Enter, a click or a tap. A stack icon marks a group. On a shared wall, use Tab or ↑ and ↓ to choose a photograph and select it to look closer. Click the background or press Escape to go back one view. The gallery remembers the filter, sort order and scroll position you left. Press `G` to return directly to the gallery.

Select an individual photograph again to see it without the frame. Scroll over a detail or pinch to zoom, then drag to pan. Use `+` and `-` to zoom with the keyboard or `0` to fit the whole photo. Use ← and → to browse, or swipe when the photo fits the screen. Click anywhere or press Escape to return to the wall with your settings intact.

Open **Style** with the sliders button or `S` in the gallery or on a wall. Mix a frame design, wall color and lighting, or choose a custom wall color with the multicolor swatch. Try Oak with Sand and Warm, Salon with Mist and Soft, or Slim with Deep blue and Spotlight. Changes appear immediately and are saved in this browser when local storage is available. **Reset** restores black frames, a graphite wall and spotlight lighting. Press Escape to close the panel.

The gallery always shows framed prints. On an individual photo or a shared wall, use **Frames** or `F` to hide or restore the frame and mat. The sun switch or `L` turns the chosen lighting off or on. The title, capture year when known and optional caption stay below the photograph. Hover over the small museum label at the lower right to read it, or click, tap or press `I` to pin or dismiss it. Use ← and → or swipe to browse. `Ctrl+D` closes the app.

To add a print, run `node scripts/photo.mjs new-id "path/to/original.jpg"` from the repository root. Use a unique lowercase ID with letters, digits and hyphens. The script writes two WebP sizes under [public/photography](public/photography) and prints the ID, display dimensions and original size. Paste those lines into [gallery.yaml](src/content/photography/gallery.yaml) and add a `title`. Keep the original outside the repository. The script strips embedded metadata, so only the details you enter in the catalogue are displayed.

The file order controls the gallery. Give photos the same `album` to create a collection, or omit it to leave them unfiled. Give photos the same `group` to hang them together at the first member's position. A collection can include both individual and grouped prints. Optional label fields are `caption`, `location`, `date` (quoted YYYY-MM-DD), `camera`, `lens` and `exposure`.

Edit [PhotoGallery.astro](src/components/PhotoGallery.astro) for the controls, [gallery.css](src/styles/gallery.css) for the wall, frame and label styling, and [gallery.ts](src/lib/gallery.ts) for interactions and label contents. [galleryLayout.ts](src/lib/galleryLayout.ts) sizes the gallery prints and positions each photograph and label. [galleryStyle.ts](src/lib/galleryStyle.ts) defines the designs, colors and lighting options, and [galleryStyle.css](src/styles/galleryStyle.css) styles the swatch panel.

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
