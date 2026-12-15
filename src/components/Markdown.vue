<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'

const props = withDefaults(
  defineProps<{
    /** Raw Markdown source, for content already imported by the caller. */
    content?: string
    /** Render this page title as its H1 and omit the first H1 from the Markdown body. */
    title?: string
    /** Project-relative Markdown file path, such as `content/etiquette.md`. */
    src?: string
    /** Add section IDs and permalink links to level-two headings. */
    useAnchors?: boolean
  }>(),
  {
    useAnchors: false,
  },
)

const markdownFiles = import.meta.glob<string>('../../content/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
})

markdown.core.ruler.push('heading_ids', (state) => {
  if (!props.useAnchors) return

  const usedIds = new Map<string, number>()

  for (let index = 0; index < state.tokens.length; index += 1) {
    const token = state.tokens[index]
    if (!token || token.type !== 'heading_open' || token.tag !== 'h2') continue

    const heading = state.tokens[index + 1]
    const baseId =
      (heading?.content ?? 'section')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
        .replace(/^-|-$/g, '') || 'section'
    const count = usedIds.get(baseId) ?? 0
    usedIds.set(baseId, count + 1)

    token.attrSet('id', count === 0 ? baseId : `${baseId}-${count + 1}`)
    token.attrJoin('class', 'markdown-heading')
  }
})

markdown.renderer.rules.heading_close = (tokens, index, options, env, renderer) => {
  const opening = tokens[index - 2]
  if (!props.useAnchors || opening?.tag !== 'h2') {
    return renderer.renderToken(tokens, index, options)
  }

  const heading = tokens[index - 1]
  const id = opening.attrGet('id')
  const label = markdown.utils.escapeHtml(heading?.content ?? '')
  const link = `<a class="section-anchor" href="#${id}" aria-label="Link to ${label}">#</a>`

  return `${link}${renderer.renderToken(tokens, index, options)}`
}

const html = computed(() => {
  let source = props.content

  if (source === undefined && props.src) {
    const path = props.src.replace(/\?raw$/, '').replace(/^\.\//, '')
    const key = path.startsWith('../../') ? path : `../../${path.replace(/^\/+/, '')}`
    source = markdownFiles[key]

    if (source === undefined) {
      throw new Error(`Markdown file not found: ${props.src}`)
    }
  }

  let markdownSource = (source ?? '').replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
  if (props.title) markdownSource = markdownSource.replace(/^\s*#\s+.*(?:\r?\n|$)/, '')

  const title = props.title ? `<h1>${markdown.utils.escapeHtml(props.title)}</h1>` : ''
  return `${title}${markdown.render(markdownSource)}`
})
</script>

<template>
  <article class="markdown-content" v-html="html" />
</template>

<style scoped>
.markdown-content {
  color: var(--text-soft);
  font-size: 1rem;
  line-height: 1.75;
}

.markdown-content :deep(hr) {
  margin: 2rem 0;
  border: none;
  border-top: 1px solid var(--border);
}

.markdown-content :deep(h1) {
  margin: 0 0 1.5rem;
  color: var(--text-strong);
  font-size: clamp(2rem, 5vw, 3rem);
  line-height: 1.1;
}

.markdown-content :deep(h2.markdown-heading) {
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  margin: 2rem 0 0.75rem;
  padding: 1rem 0 0.25rem;
  border-bottom: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-strong);
  font-size: 1.2rem;
  font-weight: 600;
  scroll-margin-top: 24px;
}

.markdown-content :deep(.section-anchor) {
  color: var(--text-muted);
  font-size: 0.9em;
  font-weight: 400;
  text-decoration: none;
  opacity: 0;
  transition:
    color 0.2s,
    opacity 0.2s;
}

.markdown-content :deep(h2:hover .section-anchor),
.markdown-content :deep(.section-anchor:focus-visible) {
  color: var(--accent);
  opacity: 1;
}

.markdown-content :deep(p) {
  margin: 0 0 1rem;
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  margin: 0 0 1.25rem;
  padding-left: 1.4rem;
}

.markdown-content :deep(li + li) {
  margin-top: 0.35rem;
}

.markdown-content :deep(.section-highlight) {
  animation: section-highlight 2.6s ease-out;
}

@keyframes section-highlight {
  0%,
  20% {
    background: rgba(160, 223, 173, 0.14);
    box-shadow: 0 0 0 12px rgba(160, 223, 173, 0.08);
  }
  100% {
    background: transparent;
    box-shadow: 0 0 0 0 transparent;
  }
}

@media (hover: none) {
  .markdown-content :deep(.section-anchor) {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .markdown-content :deep(.section-highlight) {
    animation: none;
    background: rgba(160, 223, 173, 0.14);
  }
}
</style>
