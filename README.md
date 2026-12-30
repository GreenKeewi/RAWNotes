<div align="center">
  <h1>RAWNotes</h1>
  <p>A quiet space to read and write. Your notes stay in your browser.</p>
  <p><strong><a href="https://greenkeewi.github.io/RAWNotes/">Open RAWNotes ↗</a></strong> &nbsp; · &nbsp; <a href="#editor-guide">Editor guide</a> &nbsp; · &nbsp; <a href="#run-locally">Run locally</a></p>
</div>

<a href="https://greenkeewi.github.io/RAWNotes/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/night.jpg">
    <img width="100%" alt="A Kyoto travel note with a cherry blossom illustration, checklist, and walking itinerary in RAWNotes" src="docs/images/light.jpg">
  </picture>
</a>

<p align="center"><a href="docs/images/light.jpg">Light mode</a> &nbsp; · &nbsp; <a href="docs/images/night.jpg">Dark mode</a></p>

## A closer look

<p>
  <img width="49%" src="docs/images/format.jpg" alt="The floating glass toolbar appears just above the selected words">
  <img width="49%" src="docs/images/blocks.jpg" alt="The dark block menu offers insertion, duplication, movement, and deletion">
</p>

**Select a phrase** to bring the formatting tools to your cursor. **Right-click a block** to move, duplicate, or delete it. The controls disappear when you get back to writing.

The screenshots show a sample travel journal. [Open the app](https://greenkeewi.github.io/RAWNotes/) to start with a blank page. Type `/` to explore the available blocks.

## Run locally

Use Node.js 22 or newer and npm. The reference build uses Node.js 24.

```sh
git clone https://github.com/GreenKeewi/RAWNotes.git
cd RAWNotes
npm ci
npm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). The first visit starts with a blank note. No API keys, accounts, or database server are required.

## Editor guide

| To do this           | Use                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------- |
| Find or switch notes | Press **⌘ K** or **Ctrl K**, then start typing.                                           |
| Create a note        | Open the stack and choose **+**, or press **Option N** / **Alt N**.                       |
| Format a phrase      | Select text for bold, italic, underline, highlight, and links.                            |
| Add a block          | Type `/` at the start of a line, filter by name, and press **Enter**.                     |
| Rearrange a page     | Drag the six-dot handle beside a block.                                                   |
| Duplicate or delete  | Right-click a block or click its handle. Right-click a list item to target just that row. |
| Undo an edit         | Press **⌘ Z** or **Ctrl Z** while editing.                                                |
| Transfer notes | Open the stack → download icon → **Export all notes** or **Import all notes**. |

The formatting bar sits above the first selected line. Near the top of the screen it moves below the selection. It follows scrolling and respects the system’s reduced-motion preference.

Blocks include paragraphs, three heading levels, checklists, bulleted and numbered lists, quotes, code, dividers, and images.

## Move your notebook

1. In the original browser, open the stack in the top right and select the download icon. Choose **Export all notes**.
2. Save the JSON file privately. It contains every note, including Trash, with rich text, images, favorites, and dates. If a linked image cannot be embedded, the export stops and tells you which note needs attention.
3. In the destination browser, open the same menu and choose **Import all notes**. Select your file, check the counts, then choose **Merge notes**.
4. Check a formatted note and an image before clearing the original browser. Repeating the import skips exact matches. If a note changed on either side, both versions are kept.

The JSON file is unencrypted. Only import backups you trust. Use **Export current note as Markdown** for a readable copy of a single note.

## Where notes live

RAWNotes saves the notebook to IndexedDB in the current browser profile. Different origins have separate notebooks, including `localhost` and `127.0.0.1`. Use the same address each time.

- Clearing site data removes local notes. Export important notes before switching devices or clearing storage.
- Markdown export covers one note at a time. It does not preserve every visual style or notebook setting.
- Use one editing tab at a time. There is no cross-tab conflict resolution or cloud sync.
- Deleted notes can be restored from the circular arrow in the notes menu. Use editor undo for deleted blocks.

## Development

| Command          | Purpose                                                               |
| ---------------- | --------------------------------------------------------------------- |
| `npm start`      | Build and serve the app locally. Restart after changing source files. |
| `npm test`       | Run backup and toolbar geometry tests with Node’s test runner.                   |
| `npm run build`  | Bundle the app and copy static assets into `dist/`.                   |
| `npm run format` | Format project code and documentation with Prettier.                  |

### Code map

- [src/app.jsx](src/app.jsx) connects React, Tiptap, note storage, slash commands, and block actions.
- [src/useSelectionToolbar.js](src/useSelectionToolbar.js) reads the selected text rectangles and tracks viewport changes.
- [src/placement.mjs](src/placement.mjs) calculates the toolbar position independently of the browser. [Tests](tests/placement.test.mjs) cover wrapping, edges, zoom, and scrolling.
- [src/Motion.jsx](src/Motion.jsx) handles enter and exit transitions, formatting changes, and block movement.
- [public/style.css](public/style.css) contains the editor layout, themes, and motion preferences.
- [scripts/](scripts/) contains the static asset and local preview scripts.

### GitHub Pages

[The Pages workflow](.github/workflows/pages.yml) tests and builds each push to `main`, then publishes only `dist/`. To deploy a fork, select **GitHub Actions** in **Settings → Pages** and run **Publish RAWNotes** from the Actions tab.

### Other static hosting

Run `npm ci` and `npm run build`, then serve the contents of `dist/` over HTTPS. The build includes the font and UI assets. Each visitor gets their own browser-local notebook.

### Before submitting changes

Run the tests and build. In a temporary note, select text across two lines, scroll with the toolbar open, and toggle bold twice. Check a block edit and undo, then reload to verify persistence. Use fictional notes in screenshots and bug reports.

## Credits

Built with [React](https://react.dev/), [Tiptap](https://tiptap.dev/), [Lucide](https://lucide.dev/), [Inter](https://rsms.me/inter/), and [Liquid Glass UI](https://liquidglass.onemorethink.dev/). See [third-party notices](THIRD_PARTY.md).
