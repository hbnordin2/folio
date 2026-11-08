## MODIFIED Requirements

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
