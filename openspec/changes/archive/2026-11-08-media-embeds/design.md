# Design: audio and video embeds

## Syntax

There is no new syntax. Media is a CommonMark image whose URL points to media:

```markdown
![Standup, 3 Nov](recordings/standup.m4a)
![Demo](https://example.com/demo.mp4#t=12 "Product demo")
![](https://youtu.be/dQw4w9WgXcQ?t=42)
```

The alt text is the caption, and the title is the tooltip. Both work as they already do for images.
Other renderers show a broken image or the alt text. That is the cost of keeping one portable form.
The alternatives are worse:

- raw `<audio>` HTML is shown and never rendered (AGENTS.md rule 2)
- `![[…]]` is Obsidian-only (see the proposal)

## Choosing the kind

A new `resolveMedia(src, options)` in core turns a URL into
`{ kind: 'image' | 'audio' | 'video' | 'embed', url }`. Both the core widget and the UI kit's view
use it, so the two cannot disagree. Today the view calls `youtubeEmbed` directly.

It tries these in order and stops at the first answer:

1. **`embeds` resolvers** (YouTube and Vimeo by default) → `embed`, with the frame address.
2. **The `mediaKind` option**, the host's own `(src) => MediaKind | null`. Use it for URLs such as
   `/files/8f3a` that carry no extension.
3. **`data:` URLs** → from the MIME type: `audio/*`, `video/*` or `image/*`.
4. **The extension in the URL's path**, ignoring the query and fragment and any letter case:
   - audio: `mp3 m4a aac wav flac ogg oga opus`
   - video: `mp4 m4v mov webm ogv mkv`
5. **Anything else** → `image`, which is today's behaviour.

`webm` counts as video, as in Obsidian. Obsidian's recorder writes audio-only `.webm`, and a
`<video>` element plays those too. The view sizes the player to the media once it loads, so an
audio-only file shows a control bar, not an empty frame.

`blob:` URLs, such as the playground's local uploads, carry no type. A blob URL that steps 1–4
cannot place is drawn as an image first. If the image fails to load, `probeMediaKind` loads the
URL's metadata into a `<video>` element, which reads audio too. If there is a picture size, it is
video; otherwise, audio. The widget, or the UI kit's view, then redraws as a player.

The design first named `fetch` for this. Core's lint forbids network I/O of its own
(`no-restricted-globals`), and the probe needs none: the element loads the URL as the image did.
Nothing is stored. The answer is derived from the URL every time, so the Markdown stays the whole
document.

## Start times

Start times are part of the URL, so they need no new syntax:

- **Audio and video:** media fragments (`#t=30`, `#t=1:30`) already work, because the URL reaches
  the element as written.
- **YouTube:** `youtubeEmbed` turns `t=` or `start=` (`42`, `42s` or `1m2s`) into the embed's
  `start=`.
- **Vimeo:** `vimeoEmbed` keeps a `#t=` fragment.

## Players in the editor

The player widget draws `<audio controls>` or `<video controls>`, with:

- `preload="metadata"`, so nothing downloads before play
- the alt text as `aria-label`
- the title as `title`

Its `ignoreEvent` returns true for events on the controls. Clicking play then neither moves the
selection into the image nor reveals its Markdown. Without this, the first click would replace the
player with its source. To edit the Markdown, use the keyboard or the context menu, exactly as for
an image today:

- **Live mode:** arrow into the line.
- **Document mode:** Mod-Alt-/.
- **The UI kit's view:** the code button.

Embeds already behave this way, because iframes keep their events.

In document mode, the media range is atomic, like an image's. Backspace after it removes the whole
line of syntax.

`renderToHTML` serializes what the widgets draw, so exported HTML has working players. Printing
shows the video's first frame, as the browser does. An audio player prints as an empty control.
This is acceptable.

## Files and paste

- **`FileHandler`'s default `accept`** becomes `['image/*', 'audio/*', 'video/*']`. It still
  inserts `![](url)`. A host whose upload URLs carry no extension sets `mediaKind`, or keeps
  `accept: ['image/*']`. The change notes this.
- **Pasted HTML:**
  - `<audio src>`, `<video src>` and a `<source src>` inside either become `![](src)`
  - `aria-label` or `title` becomes the alt text
  - other attributes are dropped, as for images

## UI kit

- **`ImageView`** calls `resolveMedia` and draws:
  - an image or an iframe, as today
  - an `<audio>` or `<video>` element with controls

  The caption bar (alt text, edit Markdown, remove) is unchanged. Clicks on the controls do not
  select the view.
- **Insert menu:**
  - "Audio or video…" opens the image dialog in media mode
  - in media mode, the dialog's file input accepts `audio/*,video/*`
  - the URL field's placeholder reads "Paste an audio, video or YouTube link…"

  Both items need the `image` extension.
- **Context menu:** "Remove image" becomes "Remove image", "Remove audio", "Remove video" or
  "Remove embed", by kind. The view's remove button is named the same way, and its alt-text field
  is labelled "Caption" for media.
- **`jsx-a11y/media-has-caption`** is off in `.oxlintrc.json`. Players draw media that a document
  links to, and Markdown has no place for a caption track. The alt text labels each player.
- **Styles:**
  - `.folio-audio` is full width, with no frame
  - `.folio-video` is full width and at most 70% of the viewport's height, on black

## Testing

- **Core unit (`media.unit.test.ts`):**
  - `resolveMedia` over extensions, case, query and fragment, `data:` MIME, the `mediaKind`
    option and the order of embeds
  - YouTube and Vimeo start times
  - a property: for any string, the result is one of the four kinds, and `url` is the input
    unless an embed resolver claimed it
- **Core browser (`media.browser.test.ts`):**
  - `![](a.mp3)` draws an `audio` element with controls
  - a click on the player leaves the selection and the Markdown untouched, in both modes
  - a `blob:` URL of an audio file becomes a player
  - `renderToHTML` contains the `<video>`
  - a dropped audio file inserts `![](url)`
  - pasted `<video>` HTML becomes `![](src)`
  - the round-trip property test already covers byte-for-byte saving, and gains media URLs in its
    generator
- **UI browser:**
  - the view draws a player with a caption
  - the insert dialog's media mode
  - the context menu's "Remove video"
