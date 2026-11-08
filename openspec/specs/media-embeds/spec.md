# media-embeds Specification

## Purpose
Audio, video and embedded pages in the one form Markdown already has: `![alt](url)`, drawn as a
player or a frame when its URL points to media, with nothing stored that the URL does not hold.

## Requirements

### Requirement: An image URL that points to media is drawn as a player

`![alt](url "title")` MUST be drawn as an audio player, a video player, an embedded page or an
image, chosen from the URL alone. Embed resolvers come first, then the `mediaKind` option, then a
`data:` URL's MIME type, then the path's extension. Anything else is drawn as an image.

#### Scenario: Audio and video files

- **WHEN** `![Standup](rec/standup.M4A?v=2)` and `![](demo.mp4#t=12)` are loaded and the cursor is elsewhere
- **THEN** an `audio` element with controls and the label `Standup` is drawn, and a `video` element whose source is `demo.mp4#t=12`
- **TEST** `packages/core/test/media.browser.test.ts` › "audio and video URLs draw players"

#### Scenario: The kind comes from the URL

- **WHEN** `resolveMedia` is given extensions in any case with queries and fragments, `data:audio/…` URLs, a `mediaKind` option, and YouTube and Vimeo links
- **THEN** each gets its kind, embed resolvers win over extensions, `mediaKind` wins over `data:` and extensions, and an unknown URL is an image
- **TEST** `packages/core/test/media.unit.test.ts` › "resolveMedia chooses the kind from the URL"

#### Scenario: Start times live in the URL

- **WHEN** `https://youtu.be/dQw4w9WgXcQ?t=1m2s` and `https://vimeo.com/76979871#t=30s` are resolved
- **THEN** their embed addresses start at 62 seconds and at 30 seconds
- **TEST** `packages/core/test/media.unit.test.ts` › "YouTube and Vimeo keep their start times"

#### Scenario: Local uploads

- **WHEN** a `blob:` URL of a WAV file is loaded as `![Memo](blob:…)`
- **THEN** an audio player labelled `Memo` is drawn once the image fails to load and the file's metadata is read, and the document is unchanged
- **TEST** `packages/core/test/media.browser.test.ts` › "a blob URL that is not an image is drawn as a player"

### Requirement: Players are used in place

Using a player's controls MUST NOT move the selection or reveal the Markdown, in any mode.

#### Scenario: Pressing play

- **WHEN** an audio player is clicked in Live mode and in document mode, with the cursor in another paragraph
- **THEN** the selection and the document are unchanged, and the player is still drawn
- **TEST** `packages/core/test/media.browser.test.ts` › "clicking a player keeps the cursor and the Markdown"

### Requirement: Media comes in as Markdown

Pasted HTML media MUST become `![alt](src)`, and `renderToHTML` MUST draw players.

#### Scenario: Pasted video HTML

- **WHEN** `<video title="Demo"><source src="demo.mp4"></video>` is pasted as HTML
- **THEN** `![Demo](demo.mp4)` is inserted
- **TEST** `packages/core/test/media.browser.test.ts` › "pasted audio and video HTML become Markdown"

#### Scenario: Exported HTML

- **WHEN** `![](demo.webm)` is rendered with `renderToHTML`
- **THEN** the HTML holds a `video` element with controls and that source
- **TEST** `packages/core/test/media.browser.test.ts` › "renderToHTML draws players"

### Requirement: The UI kit draws and inserts media

The image view MUST draw players with its caption bar. The insert menu MUST offer audio and
video. The context menu MUST name the kind it removes.

#### Scenario: The view and the menus

- **WHEN** `![Demo](demo.mp4)` is shown in the Simple Editor, it is right-clicked, and "Audio or video…" is chosen from the insert menu
- **THEN** a video with the caption `Demo` is drawn, the menu offers "Remove video", and the dialog's file input accepts `audio/*,video/*`
- **TEST** `packages/ui/test/media.browser.test.tsx` › "the kit draws, removes and inserts media"
