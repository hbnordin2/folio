# Proposal: audio and video embeds

## Why

Obsidian draws audio and video files as players. The user wants the same in Folio, in a form
Markdown can hold. The dialect already chose the form (`docs/tiptap-markdown-audit.md`, "YouTube /
audio / embed"): `![](url)` is drawn as a player when the URL is media. Only half of that exists.
YouTube links embed, but `![](talk.mp3)` and `![](demo.mp4)` are drawn as broken images.

## What Changes

- **One syntax for every medium.** `![caption](url "title")` is drawn as an image, an audio
  player, a video player or an embedded page. Which one depends on the URL. Nothing new is added
  to the dialect, and other renderers still read the line as an image.
- **How the kind is chosen:**
  - by the file extension in the URL's path
  - for `data:` URLs, by their MIME type
  - for `blob:` URLs, by the blob's type
  - by a new `mediaKind` option, for hosts whose URLs carry no extension
- **Playback state that lives in the URL is honoured:**
  - a media fragment, such as `talk.mp3#t=30`
  - YouTube's `t=` start time
- **Vimeo embeds** join YouTube in the default embed resolvers.
- **Players work in place.** Clicking play, seeking or changing the volume never moves the cursor
  into the Markdown or reveals it.
- **Files and paste:**
  - `FileHandler` takes audio and video files by default, as well as images.
  - Pasted HTML `<audio>` and `<video>` become `![](src)`.
- **The UI kit:**
  - The image view draws players, with the same caption bar.
  - The insert menu gains "Audio or video…".
  - The context menu removes the right kind ("Remove video").
- **`renderToHTML`** draws players, since it draws what the editor draws.

## Not in this change

- **Obsidian's `![[recording.webm]]`.** It needs wikilinks, which Folio does not have yet. It also
  needs a way to turn a vault file name into a URL, which only the host knows. It belongs in a
  wikilinks change, together with `[[note]]`.
- **Width, height, autoplay, loop and poster.** Markdown has no place for them, so the audit bins
  them. Raw `<video>` HTML stays shown and flagged, as all raw HTML is.

## Impact

- **Core:**
  - `extensions/image.ts`
  - a new `helpers/media.ts`, for the kind resolution; the player widget stays in `image.ts`
  - `file-handler.ts`
  - `paste/html-to-markdown.ts`
  - `style/base.css`
- **UI kit:** `node-views.tsx`, `insert-menu.tsx` and `context-menu.tsx`.
- **The public API:**
  - adds `resolveMedia`, `MediaKind`, `vimeoEmbed` and the `mediaKind` option on `Image`
  - changes `FileHandler`'s default `accept`
