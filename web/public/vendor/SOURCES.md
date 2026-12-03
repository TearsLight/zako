# Third-party assets

- Editor.md 1.5.0: https://github.com/pandao/editor.md, commit `63786e671e2c1a1fd2be25b54a8910cd3bbc7c0a`, MIT license at `editor-md/LICENSE`. Includes upstream bundled CodeMirror, Marked, Font Awesome and related runtime assets with their notices.
- jQuery 3.7.1: https://github.com/jquery/jquery/tree/3.7.1, MIT license at `JQUERY-LICENSE.txt`.

`blog-editor.html`, `blog-editor.js` and `blog-editor.css` integrate and theme Editor.md for Zako. The editor runs in a separate same-origin document to scope legacy styles and listeners. Its HTML preview is disabled; the parent application renders preview with react-markdown and remark-gfm and skips raw HTML.
