import {
  type FieldValue,
  type NodeViewProps,
  probeMediaKind,
  type ResolvedMedia,
  resolveEditorMedia,
} from '@folio-editor/core'
import { type ReactNode, useState } from 'react'
import { Icon } from '../icons.tsx'

const text = (value: FieldValue | undefined): string => (typeof value === 'string' ? value : '')

/** Characters that would end the field's syntax early if typed into it. */
const ALT_BREAKERS = /[[\]\n]/g

/** A small square button for a view's controls; it keeps the editor's selection when pressed. */
const ViewButton = ({
  label,
  icon,
  onPress,
}: {
  readonly label: string
  readonly icon: string
  readonly onPress: () => void
}): ReactNode => (
  <button
    type="button"
    className="folio-ui-view-button"
    aria-label={label}
    title={label}
    onMouseDown={event => {
      event.preventDefault()
    }}
    onClick={onPress}
  >
    <Icon name={icon} />
  </button>
)

/** The image, player or frame that `media` names. */
const Media = ({
  media,
  alt,
  title,
  onDoubleClick,
  onImageError,
}: {
  readonly media: ResolvedMedia
  readonly alt: string
  readonly title: string
  readonly onDoubleClick: () => void
  readonly onImageError: () => void
}): ReactNode => {
  if (media.kind === 'embed') {
    return (
      <iframe className="folio-embed" src={media.url} title={alt === '' ? 'Embedded content' : alt} allowFullScreen />
    )
  }
  const label = alt === '' ? undefined : alt
  const tooltip = title === '' ? undefined : title
  if (media.kind === 'audio') {
    return (
      <audio className="folio-audio" src={media.url} controls preload="metadata" aria-label={label} title={tooltip} />
    )
  }
  if (media.kind === 'video') {
    return (
      <video className="folio-video" src={media.url} controls preload="metadata" aria-label={label} title={tooltip} />
    )
  }
  return (
    <img
      className="folio-image"
      src={media.url}
      alt={alt}
      title={tooltip}
      loading="lazy"
      onDoubleClick={onDoubleClick}
      onError={onImageError}
    />
  )
}

/**
 * An image, player or embed with its alt text under it. Double-click an image, or press the code
 * button, to edit its Markdown.
 */
export const ImageView = ({ editor, fields, selected, update, select, remove }: NodeViewProps): ReactNode => {
  const src = text(fields['src'])
  const alt = text(fields['alt'])
  // A `blob:` URL carries no type: an image that fails to load may be audio or video.
  const [probed, setProbed] = useState<{ readonly src: string; readonly kind: 'audio' | 'video' } | null>(null)
  const media: ResolvedMedia = probed?.src === src ? { kind: probed.kind, url: src } : resolveEditorMedia(editor, src)
  const probe = async (): Promise<void> => {
    if (!src.startsWith('blob:')) return
    const kind = await probeMediaKind(src)
    if (kind !== null) setProbed({ src, kind })
  }
  return (
    <span className="folio-ui-image" data-selected={selected ? '' : undefined} data-kind={media.kind}>
      <Media
        media={media}
        alt={alt}
        title={text(fields['title'])}
        onDoubleClick={select}
        onImageError={() => {
          void probe()
        }}
      />
      <span className="folio-ui-image-bar">
        <input
          className="folio-ui-image-alt"
          aria-label={media.kind === 'image' ? 'Alt text' : 'Caption'}
          placeholder={media.kind === 'image' ? 'Add alt text' : 'Add a caption'}
          value={alt}
          onChange={event => update({ alt: event.target.value.replaceAll(ALT_BREAKERS, '') })}
        />
        <ViewButton label="Edit Markdown" icon="code" onPress={select} />
        <ViewButton label={`Remove ${media.kind}`} icon="trash" onPress={remove} />
      </span>
    </span>
  )
}

const CALLOUT_TYPES: readonly string[] = ['note', 'info', 'tip', 'success', 'question', 'warning', 'danger', 'quote']

const CALLOUT_ICONS: Readonly<Record<string, string>> = {
  note: 'info',
  info: 'info',
  tip: 'lightbulb',
  success: 'circle-check',
  question: 'circle-help',
  warning: 'triangle-alert',
  danger: 'octagon-x',
  quote: 'quote',
}

/**
 * A callout's header line: its fold toggle, icon, type and title. The body under it stays
 * ordinary text. Press the icon to edit the header's Markdown.
 */
export const CalloutHeader = ({ fields, update, select }: NodeViewProps): ReactNode => {
  const type = text(fields['type']).toLowerCase()
  const folded = fields['folded'] === true
  const types = CALLOUT_TYPES.includes(type) ? CALLOUT_TYPES : [type, ...CALLOUT_TYPES]
  return (
    <span className="folio-ui-callout-head">
      {fields['foldable'] === true && (
        <button
          type="button"
          className="folio-ui-callout-toggle"
          aria-expanded={!folded}
          aria-label={folded ? 'Expand' : 'Collapse'}
          onMouseDown={event => {
            event.preventDefault()
          }}
          onClick={() => update({ folded: !folded })}
        >
          <Icon name="chevron-right" />
        </button>
      )}
      <ViewButton label="Edit Markdown" icon={CALLOUT_ICONS[type] ?? 'info'} onPress={select} />
      <select
        className="folio-ui-callout-type"
        aria-label="Callout type"
        value={type}
        onChange={event => update({ type: event.target.value })}
      >
        {types.map(t => (
          <option key={t} value={t}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </option>
        ))}
      </select>
      <input
        className="folio-ui-callout-title"
        aria-label="Callout title"
        placeholder="Title"
        value={text(fields['title'])}
        onChange={event => update({ title: event.target.value.replaceAll('\n', ' ') })}
      />
    </span>
  )
}

/**
 * A code block's first line in document mode: its language as a field, since the fence that holds
 * it is never shown. The code below stays ordinary text.
 */
export const CodeBlockHeader = ({ fields, update }: NodeViewProps): ReactNode => (
  <span className="folio-ui-code-head">
    <input
      className="folio-ui-code-language"
      aria-label="Code language"
      placeholder="Plain text"
      value={text(fields['language'])}
      onChange={event => update({ language: event.target.value.replaceAll(/[\s`]/g, '') })}
    />
  </span>
)
