/**
 * Tiny inline-Markdown → HTML renderer for places that aren't the main
 * editor surface (table cells). Covers the dialect's inline marks only.
 * Spike-grade: a real version should reuse the Lezer parse tree.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function renderInline(md: string): string {
  const slots: string[] = []
  const keep = (html: string) => `\u0000${slots.push(html) - 1}\u0000`
  let s = md.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`))
  s = esc(s)
  s = s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => keep(`<a href="${u}" target="_blank" rel="noopener">${t}</a>`))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/==([^=]+)==/g, '<mark>$1</mark>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[+i])
}
