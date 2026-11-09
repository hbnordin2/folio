import type { Editor } from '@folio-editor/core'

/** Whether the first letter typed will be a title, as `TitleFirst` decides. */
export const startsWithTitle = (editor: Editor): boolean =>
  editor.mode === 'document' && editor.markdownShortcuts !== 'none'

/** A document a person can start from on the blank page. */
export interface Starter {
  readonly title: string
  readonly markdown: string
}

const MEETING_NOTES = `# Meeting notes

## Attendees

- Name

## Agenda

1. Topic

## Decisions

- What was decided

## Action items

- [ ] Who does what, by when`

const PROJECT_BRIEF = `# Project brief

## Goal

What this project should achieve, in one sentence.

## Why now

The problem it solves, and who has it.

## Scope

- In scope
- Out of scope

## Milestones

| Milestone | Owner | Date |
| --- | --- | --- |
| First milestone | Name | Date |`

const TO_DO_LIST = `# To-do list

- [ ] First thing
- [ ] Second thing
- [ ] Third thing`

export const defaultStarters: readonly Starter[] = [
  { title: 'Meeting notes', markdown: MEETING_NOTES },
  { title: 'Project brief', markdown: PROJECT_BRIEF },
  { title: 'To-do list', markdown: TO_DO_LIST },
]
