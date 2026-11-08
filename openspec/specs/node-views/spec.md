# node-views Specification

## Purpose
Node views let an app draw a feature's node with its own elements, including React components,
which edit the node through its fields while the Markdown stays the document. DOM handlers and the
`drop` and `delete` events let it react to clicks, drops, pastes and keys, and `FileHandler` turns
uploaded files into Markdown.

## Requirements

### Requirement: A node view draws a node while the cursor is outside it

An extension's `addNodeView()` MUST draw its feature's node with the view's element while no
selection touches what the view covers, show the Markdown source when one does, and keep the
document byte for byte.

#### Scenario: A view replaces the node and the cursor reveals the source

- **WHEN** an image has a node view and the cursor is elsewhere
- **THEN** the view's element is drawn with the image's fields, and moving the cursor into the image shows `![alt](src)` instead
- **TEST** `packages/core/test/node-views.browser.test.ts` › "a view draws the node until the cursor touches it"

#### Scenario: A first-line view leaves the body to the preview

- **WHEN** a callout has a node view that covers its first line
- **THEN** the view replaces the header line, the default header is not drawn, and the body lines keep the callout's look
- **TEST** `packages/core/test/node-views.browser.test.ts` › "a first-line view replaces only the header"

#### Scenario: A selection over the node selects the view

- **WHEN** the whole document is selected
- **THEN** the view stays drawn with `selected` true and `data-selected` on its element
- **TEST** `packages/core/test/node-views.browser.test.ts` › "a selection across a view selects it"

#### Scenario: Views keep any document byte for byte

- **WHEN** any string is loaded into an editor with views on images and callouts
- **THEN** `getMarkdown()` returns it unchanged
- **TEST** `packages/core/test/node-views.browser.test.ts` › "views keep any document byte for byte"

### Requirement: A view edits its node through its fields

A view's `update`, `remove`, `select` and `range` MUST find the node when called, and MUST change
nothing when it is gone.

#### Scenario: Update rewrites only the field's text, and the view stays mounted

- **WHEN** a view calls `update({ alt: 'new' })` on `![old](a.png)`
- **THEN** the document is `![new](a.png)`, one undo restores it, and the same view instance receives the new fields
- **TEST** `packages/core/test/node-views.browser.test.ts` › "update writes the field and the view stays mounted"

#### Scenario: The range follows edits before the node

- **WHEN** text is typed before an image and its view then calls `remove()`
- **THEN** exactly the image's text is removed
- **TEST** `packages/core/test/node-views.browser.test.ts` › "remove finds the node after earlier edits"

#### Scenario: Select reveals the source

- **WHEN** a view calls `select()`
- **THEN** the editor has focus, the cursor is at the end of the node, and the source shows
- **TEST** `packages/core/test/node-views.browser.test.ts` › "select puts the cursor in the node"

#### Scenario: A view needs a syntax node

- **WHEN** an extension has `addNodeView` but no syntax node under its name
- **THEN** creating the editor throws an error naming the extension and `addSyntaxNodes`
- **TEST** `packages/core/test/node-views.browser.test.ts` › "a view without a syntax node fails at creation"

### Requirement: React components are node views

`ReactNodeViewRenderer(Component)` MUST render the component as a node view inside the app's React
tree, re-render it with new props, and unmount it with the view.

#### Scenario: A React view reads context and writes fields

- **WHEN** an image has a React node view that reads a context value and changes the alt text from an input
- **THEN** it shows the context value, the input's change updates the Markdown, and moving the cursor into the image unmounts it
- **TEST** `packages/react/test/node-view.browser.test.tsx` › "a React node view renders in context and edits its node"

### Requirement: DOM handlers and editor events

`handlers` and `addDOMHandlers()` MUST receive clicks, drops, pastes and keys before CodeMirror,
editor option first, then extensions by priority, and a handler that returns true MUST stop the
rest and the default.

#### Scenario: A click reports the feature under it

- **WHEN** a click handler is installed and the user clicks inside a link
- **THEN** the handler gets `node` with name `link`, its range and its `href`
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "a click handler gets the feature at the click"

#### Scenario: Handlers run in order and stop on true

- **WHEN** the editor option and two extensions handle `keydown`, and the option returns true
- **THEN** only the option's handler runs and the key does nothing else
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "the editor option runs first and true stops the rest"

#### Scenario: A paste handler can take the paste

- **WHEN** a paste handler returns true
- **THEN** nothing is inserted and the `paste` event does not fire
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "a paste handler that returns true takes the paste"

#### Scenario: Deletions are reported

- **WHEN** a transaction removes `bold` from `**bold** text`
- **THEN** a `delete` event fires with that range and text
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "the delete event reports removed text"

### Requirement: Files become Markdown

`FileHandler` MUST upload accepted pasted or dropped files and insert `![](url)` where they landed,
mapped through edits made during the upload, and MUST leave other files alone. By default it MUST
accept images, audio and video.

#### Scenario: A dropped image is uploaded and inserted

- **WHEN** an image file is dropped at a position and text is typed before it while the upload runs
- **THEN** `![](url)` is inserted at the drop position, moved by the typed text
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "a dropped image is uploaded and inserted where it landed"

#### Scenario: Other files and failures insert nothing

- **WHEN** a text file is pasted, and an image whose upload fails is pasted
- **THEN** the upload is not called for the text file, `onError` gets the failure, and the image inserts nothing
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "files that are not accepted or fail to upload insert nothing"

#### Scenario: Audio and video files are taken by default

- **WHEN** an `audio/mpeg` file and a `video/mp4` file are pasted with the default options
- **THEN** both are uploaded and inserted as `![](url)`
- **TEST** `packages/core/test/dom-handlers.browser.test.ts` › "audio and video files are uploaded by default"
