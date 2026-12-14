/*!
 * Streaming Response by Rare UI (https://rareui.com)
 * Copyright (c) 2026 Swami Malode
 * MIT + Commons Clause + Attribution. Full text: LICENSES/rare-ui.txt
 * Do not remove this notice or the visible Rare UI credit in the app.
 * Changed here: blocks are parsed by marked (tables, nested lists), more inline
 * Markdown, highlighted code, Indonesian labels, no thumbs without onFeedback, and 44px
 * action buttons on touch screens, and `renderLink` to show some links another way, such as
 * inline citations.
 */
'use client'

import { Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, type Transition, type Variants } from 'motion/react'
import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { CodeBlock } from '@/components/ui/code-block'
import { COPY_LANG, parseBlocks, withoutCopyFences, type MarkdownBlock } from '@/lib/markdown-blocks'
import { useLanguage } from '@/lib/i18n-client'
import { cn } from '@/lib/utils'

export type StreamingResponseStatus = 'streaming' | 'done' | 'stopped'
export type StreamingResponseFeedback = 'up' | 'down' | null

const SPEED = 8
const MAX_CHUNK = 3
// a backlog this many words long doubles the pace, so a burst drains fast but never jumps
const CATCH_UP = 16
const SENTENCE_PAUSE_MS = 240
const CLAUSE_PAUSE_MS = 90
const SHARPEN_MS = 260
const DEVELOP_MS = 520
const GLIDE_MS = 180
const STAGGER_MS = 16
const MAX_STAGGER_MS = 60
const COPIED_MS = 1600

const POP: Transition = { type: 'spring', duration: 0.4, bounce: 0.45 }
const SWAP: Transition = { type: 'spring', duration: 0.35, bounce: 0.2 }
const INSTANT: Transition = { duration: 0 }

const rowVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } },
}

const itemVariants: Variants = {
    hidden: { opacity: 0, y: 4, filter: 'blur(4px)' },
    show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: SWAP },
}

type Inline =
    | { type: 'text'; text: string }
    | { type: 'strong'; children: Inline[] }
    | { type: 'em'; children: Inline[] }
    | { type: 'del'; children: Inline[] }
    | { type: 'code'; text: string }
    | { type: 'image'; src: string; alt: string }
    | { type: 'link'; href?: string; children: Inline[] }

const SAFE_HREF = /^(https?:|mailto:|\/|#)/i
// Only same-origin image links from the image_search tool render; every other image stays alt text,
// so a page read by a tool cannot use one to leak the conversation.
const SAFE_IMAGE = /^\/api\/image\?id=[0-9a-f-]{36}$/i
const ESCAPE = /[!-/:-@[-`{-~]/
// sticky, so each can be tried at the current position without copying the rest of the text
const IMAGE = /!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/y
const LINE_BREAK = /<br\s*\/?>/iy
const BARE_URL = /https?:\/\/[^\s<>`*|]*[^\s<>`*|.,:;!?'"()[\]]\/?/y

function matchAt(pattern: RegExp, src: string, at: number) {
    pattern.lastIndex = at
    return pattern.exec(src)
}

// urls like wikipedia's carry their own parentheses
function closingParen(src: string, from: number) {
    let depth = 0
    for (let i = from; i < src.length; i += 1) {
        if (src[i] === '(') {
            depth += 1
        } else if (src[i] === ')') {
            if (!depth) {
                return i
            }
            depth -= 1
        }
    }
    return -1
}

// while streaming, an unclosed marker counts as closed so text never flashes raw asterisks and then reflows
function parseInline(src: string, final: boolean): Inline[] {
    const out: Inline[] = []
    let text = ''
    let i = 0
    const flush = () => {
        if (text) {
            out.push({ type: 'text', text })
            text = ''
        }
    }
    const close = (marker: string, from: number) => {
        const end = src.indexOf(marker, from)
        return end < 0 && final ? -2 : end
    }
    while (i < src.length) {
        const c = src[i]
        const next = src[i + 1] ?? ''
        if (c === '\\' && ESCAPE.test(next)) {
            text += next
            i += 2
            continue
        }
        if (c === '!' && next === '[') {
            const image = matchAt(IMAGE, src, i)
            if (image) {
                i += image[0].length
                if (SAFE_IMAGE.test(image[2])) {
                    flush()
                    out.push({ type: 'image', src: image[2], alt: image[1] })
                } else {
                    text += image[1]
                }
                continue
            }
        }
        if (c === '<') {
            const br = matchAt(LINE_BREAK, src, i)
            if (br) {
                text += '\n'
                i += br[0].length
                continue
            }
        }
        if (c === 'h' && !/\w/.test(src[i - 1] ?? '')) {
            const url = matchAt(BARE_URL, src, i)?.[0]
            if (url) {
                flush()
                out.push({ type: 'link', href: url, children: [{ type: 'text', text: url }] })
                i += url.length
                continue
            }
        }
        if (c === '~' && next === '~' && src[i + 2] && !/\s/.test(src[i + 2])) {
            const end = close('~~', i + 2)
            if (end !== -2) {
                flush()
                out.push({ type: 'del', children: parseInline(src.slice(i + 2, end < 0 ? undefined : end), final) })
                i = end < 0 ? src.length : end + 2
                continue
            }
        }
        if (c === '`') {
            const end = close('`', i + 1)
            if (end !== -2) {
                flush()
                out.push({ type: 'code', text: src.slice(i + 1, end < 0 ? undefined : end) })
                i = end < 0 ? src.length : end + 1
                continue
            }
        } else if (c === '*' && next === '*' && src[i + 2] && !/\s/.test(src[i + 2])) {
            const end = close('**', i + 2)
            if (end !== -2) {
                flush()
                out.push({ type: 'strong', children: parseInline(src.slice(i + 2, end < 0 ? undefined : end), final) })
                i = end < 0 ? src.length : end + 2
                continue
            }
        } else if ((c === '*' || (c === '_' && !/\w/.test(src[i - 1] ?? ''))) && next && !/\s/.test(next)) {
            const end = close(c, i + 1)
            if (end !== -2) {
                flush()
                out.push({ type: 'em', children: parseInline(src.slice(i + 1, end < 0 ? undefined : end), final) })
                i = end < 0 ? src.length : end + 1
                continue
            }
        } else if (c === '[') {
            const bracket = src.indexOf(']', i + 1)
            const after = src[bracket + 1]
            const pending = bracket < 0 || after === undefined
            if ((pending && !final) || after === '(') {
                const paren = after === '(' ? closingParen(src, bracket + 2) : -1
                if (!(final && after === '(' && paren < 0)) {
                    const href = paren >= 0 ? src.slice(bracket + 2, paren) : undefined
                    flush()
                    out.push({
                        type: 'link',
                        href: href && SAFE_HREF.test(href) ? href : undefined,
                        children: parseInline(src.slice(i + 1, bracket < 0 ? undefined : bracket), final),
                    })
                    i = paren >= 0 ? paren + 1 : after === '(' || bracket < 0 ? src.length : bracket + 1
                    continue
                }
            }
        }
        text += c
        i += 1
    }
    flush()
    return out
}

// only whole words show while streaming, so a word never appears half-typed
function wordEnds(text: string, final: boolean) {
    const ends: number[] = []
    for (const match of text.matchAll(/\S+/g)) {
        const end = match.index + match[0].length
        if (end < text.length || final) {
            ends.push(end)
        }
    }
    return ends
}

const fresh = { at: 0, n: 0 }

function Word({ animate, ink, children }: { animate: boolean; ink?: string; children: React.ReactNode }) {
    const ref = useRef<HTMLSpanElement>(null)

    useLayoutEffect(() => {
        const el = ref.current
        if (!el || !animate) {
            return
        }
        // words that mount in the same frame stagger in reading order
        const now = performance.now()
        if (now - fresh.at > 8) {
            fresh.at = now
            fresh.n = 0
        }
        const delay = Math.min(fresh.n * STAGGER_MS, MAX_STAGGER_MS)
        fresh.n += 1
        el.animate([{ filter: 'blur(5px)' }, { filter: 'blur(0px)' }], {
            duration: SHARPEN_MS,
            delay,
            easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
            fill: 'backwards',
        })
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: DEVELOP_MS,
            delay,
            easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)',
            fill: 'backwards',
        })
        if (ink) {
            const settled = getComputedStyle(el).color
            el.animate([{ color: ink }, { color: settled }], { duration: DEVELOP_MS, delay, easing: 'ease-out', fill: 'backwards' })
        }
    }, [animate, ink])

    return <span ref={ref}>{children}</span>
}

export type RenderLink = (link: { href: string; text: string }) => React.ReactNode | null

type Ctx = { i: number; from: number; ink?: string; caret: React.ReactNode; renderLink?: RenderLink }

function plainText(nodes: Inline[]): string {
    return nodes
        .map((node) => (node.type === 'text' || node.type === 'code' ? node.text : node.type === 'image' ? node.alt : plainText(node.children)))
        .join('')
}

function renderInline(nodes: Inline[], ctx: Ctx): React.ReactNode[] {
    return nodes.flatMap((node): React.ReactNode[] => {
        const key = ctx.i
        if (node.type === 'text') {
            return node.text.split(/(\s+)/).map((token, t) => {
                if (!token) {
                    return null
                }
                if (/^\s+$/.test(token)) {
                    return token.includes('\n') ? <br key={`b${key}-${t}`} /> : token
                }
                ctx.i += 1
                return (
                    <Word key={`w${ctx.i}`} animate={ctx.i > ctx.from} ink={ctx.ink}>
                        {token}
                    </Word>
                )
            })
        }
        if (node.type === 'image') {
            ctx.i += 1
            return [
                <img
                    key={`img${key}`}
                    src={node.src}
                    alt={node.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="my-2 max-h-96 rounded-xl border border-border bg-muted"
                />,
            ]
        }
        if (node.type === 'code') {
            ctx.i += 1
            return [
                <Word key={`w${ctx.i}`} animate={ctx.i > ctx.from} ink={ctx.ink}>
                    <code className="rounded-md bg-black/[0.05] px-1.5 py-0.5 font-mono text-[0.85em] dark:bg-white/[0.08]">
                        {node.text}
                    </code>
                </Word>,
            ]
        }
        const children = renderInline(node.children, ctx)
        if (node.type === 'strong') {
            return [
                <strong key={`s${key}`} className="font-semibold">
                    {children}
                </strong>,
            ]
        }
        if (node.type === 'em') {
            return [<em key={`e${key}`}>{children}</em>]
        }
        if (node.type === 'del') {
            return [<del key={`d${key}`}>{children}</del>]
        }
        // the link text was counted above, so words animate the same with or without renderLink
        const custom = node.href && ctx.renderLink?.({ href: node.href, text: plainText(node.children) })
        if (custom) {
            return [
                <Word key={`l${key}`} animate={ctx.i > ctx.from} ink={ctx.ink}>
                    {custom}
                </Word>,
            ]
        }
        return [
            node.href ? (
                <a
                    key={`a${key}`}
                    href={node.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[1.5px] underline-offset-4"
                    style={{ textDecorationColor: `color-mix(in srgb, ${ctx.ink ?? 'currentColor'} 40%, transparent)` }}
                >
                    {children}
                </a>
            ) : (
                <span key={`a${key}`} className="underline decoration-[1.5px] underline-offset-4 opacity-80">
                    {children}
                </span>
            ),
        ]
    })
}

type CaretTrack = { x: number; y: number; glide?: Animation } | null

function Caret({ ink, reduced, trackRef }: { ink?: string; reduced: boolean; trackRef: React.RefObject<CaretTrack> }) {
    const ref = useRef<HTMLSpanElement>(null)

    // the dot slides to each new word, starting from wherever it visibly is so a slide cut short never snaps back
    useLayoutEffect(() => {
        const el = ref.current
        if (!el) {
            return
        }
        const last = trackRef.current
        const offset = (last?.glide?.effect as KeyframeEffect | null | undefined)?.target === el ? Number.parseFloat(getComputedStyle(el).translate) || 0 : 0
        const rect = el.getBoundingClientRect()
        const x = rect.left - offset
        if (last && last.x === x && last.y === rect.top) {
            return
        }
        last?.glide?.cancel()
        const from = last ? last.x + offset - x : 0
        const sameLine = last && Math.abs(last.y - rect.top) <= 2
        trackRef.current = {
            x,
            y: rect.top,
            glide:
                sameLine && from < 0 && !reduced
                    ? el.animate([{ translate: `${from}px 0` }, { translate: '0 0' }], {
                          duration: GLIDE_MS,
                          easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)',
                      })
                    : undefined,
        }
    })

    return (
        <span
            ref={ref}
            aria-hidden
            data-slot="streaming-response-caret"
            className="ml-1.5 inline-block size-[0.4em] rounded-full bg-current align-[0.05em] opacity-60 motion-safe:animate-pulse"
            style={ink ? { backgroundColor: ink } : undefined}
        />
    )
}

// unchanged while the text around it grows, so a finished block is highlighted only once
const FencedCode = memo(function FencedCode({ lang, text }: { lang: string; text: string }) {
    const { t } = useLanguage()
    const copyReady = lang === COPY_LANG
    return (
        <CodeBlock
            code={text}
            language={lang}
            filename={copyReady ? t('reply.copyReady') : lang || t('reply.copyText')}
            prose={copyReady}
            accent="#3f9a3a"
            showLineNumbers={false}
            style={{ '--cb-bg': 'var(--card)', '--cb-border': 'var(--border)' } as React.CSSProperties}
        />
    )
})

function IconButton({
    label,
    pressed,
    className,
    ...props
}: React.ComponentProps<'button'> & { label: string; pressed?: boolean }) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={pressed}
            className={cn(
                'relative flex size-8 cursor-pointer items-center justify-center rounded-full outline-none pointer-coarse:size-11 transition-colors hover:bg-black/[0.05] hover:text-black focus-visible:ring-2 focus-visible:ring-black/20 dark:hover:bg-white/[0.08] dark:hover:text-white dark:focus-visible:ring-white/30',
                className,
            )}
            {...props}
        />
    )
}

function SwapIcon({ on, off, onIcon }: { on: boolean; off: React.ReactNode; onIcon: React.ReactNode }) {
    const reduced = useReducedMotion()
    return (
        <span className="grid">
            <AnimatePresence initial={false}>
                <motion.span
                    key={on ? 'on' : 'off'}
                    className="col-start-1 row-start-1 grid place-items-center"
                    initial={{ scale: 0.5, opacity: 0, filter: 'blur(3px)' }}
                    animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                    exit={{ scale: 0.5, opacity: 0, filter: 'blur(3px)' }}
                    transition={reduced ? INSTANT : SWAP}
                >
                    {on ? onIcon : off}
                </motion.span>
            </AnimatePresence>
        </span>
    )
}

export type StreamingResponseProps = Omit<React.ComponentProps<'div'>, 'children'> & {
    text: string
    status?: StreamingResponseStatus
    speed?: number
    ink?: string
    actions?: boolean
    defaultFeedback?: StreamingResponseFeedback
    onFeedback?: (feedback: StreamingResponseFeedback) => void
    onRetry?: () => void
    onCopy?: (text: string) => void
    /** Return a node to show a link your way, or null for the usual link. */
    renderLink?: RenderLink
}

function StreamingResponse({
    text,
    status = 'done',
    speed = SPEED,
    ink,
    actions = true,
    defaultFeedback = null,
    onFeedback,
    onRetry,
    onCopy,
    renderLink,
    className,
    ...props
}: StreamingResponseProps) {
    const { t } = useLanguage()
    const reduced = !!useReducedMotion()
    const streaming = status === 'streaming'

    // text that is already there on mount, like history, shows at once without animating
    const [initial] = useState(() => (status === 'streaming' ? 0 : text.length))
    const [shown, setShown] = useState(initial)
    const [initialWords] = useState(() => {
        const ctx: Ctx = { i: 0, from: Infinity, ink, caret: null }
        parseBlocks(text.slice(0, initial), true).forEach((block) => renderBlock(block, ctx, false))
        return ctx.i
    })
    const count = useRef(wordEnds(text.slice(0, initial), true).length)
    const wait = useRef(0)
    const [run, setRun] = useState(0)
    const seen = useRef(text.slice(0, initial))

    useEffect(() => {
        if (status === 'stopped') {
            return
        }
        const ends = wordEnds(text, !streaming)
        let frame = 0
        let last = performance.now()
        const tick = (now: number) => {
            wait.current -= Math.min(now - last, 100)
            last = now
            // anything but an append, like a regenerated answer, starts over
            if (!text.startsWith(seen.current)) {
                count.current = 0
                wait.current = 0
                setRun((n) => n + 1)
            }
            if (reduced) {
                count.current = ends.length
            }
            // words land in uneven chunks after uneven gaps, like tokens off a real model
            while (wait.current <= 0 && count.current < ends.length) {
                const backlog = ends.length - count.current
                const chunk = 1 + Math.floor(Math.random() * MAX_CHUNK) + Math.floor(backlog / CATCH_UP)
                count.current = Math.min(ends.length, count.current + chunk)
                const tail = text[ends[count.current - 1] - 1]
                const pause = /[.!?]/.test(tail) ? SENTENCE_PAUSE_MS : /[,;:]/.test(tail) ? CLAUSE_PAUSE_MS : 0
                const gap = ((chunk * 1000) / Math.max(speed, 1)) * (0.5 + Math.random())
                wait.current += (gap + pause) / (1 + backlog / CATCH_UP)
            }
            // a finished answer ending in whitespace still counts as fully shown
            const end = !streaming && count.current >= ends.length ? text.length : (ends[count.current - 1] ?? 0)
            seen.current = text.slice(0, end)
            setShown(end)
            if (count.current < ends.length) {
                frame = requestAnimationFrame(tick)
            }
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [text, status, streaming, speed, reduced])

    const visible = text.slice(0, shown)
    const settled = status === 'stopped' || (!streaming && shown >= text.length)
    const caretTrack = useRef<CaretTrack>(null)
    const caret = !settled ? <Caret key="caret" ink={ink} reduced={reduced} trackRef={caretTrack} /> : null

    const ctx: Ctx = { i: 0, from: reduced ? Infinity : run ? 0 : initialWords, ink, caret, renderLink }
    const blocks = parseBlocks(visible, settled)
    const content = blocks.map((block, n) => (
        <React.Fragment key={`b${run}-${n}`}>{renderBlock(block, ctx, n === blocks.length - 1 && !!caret, settled || n < blocks.length - 1)}</React.Fragment>
    ))

    const [feedback, setFeedback] = useState<StreamingResponseFeedback>(defaultFeedback)
    const [copied, setCopied] = useState(false)
    const [spins, setSpins] = useState(0)
    const copyTimer = useRef<number | undefined>(undefined)
    useEffect(() => () => window.clearTimeout(copyTimer.current), [])

    const copy = () => {
        // after a stop, copy what the reader actually saw
        const value = status === 'stopped' ? visible : text
        navigator.clipboard?.writeText(withoutCopyFences(value)).catch(() => {})
        onCopy?.(value)
        setCopied(true)
        window.clearTimeout(copyTimer.current)
        copyTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS)
    }

    const vote = (value: 'up' | 'down') => {
        const next = feedback === value ? null : value
        setFeedback(next)
        onFeedback?.(next)
    }

    return (
        <div
            data-slot="streaming-response"
            data-status={status}
            aria-busy={!settled}
            className={cn('flex flex-col text-[15px] leading-7', className)}
            {...props}
        >
            <div className="flex flex-col gap-4 break-words">{content.length ? content : caret && <p>{caret}</p>}</div>

            <AnimatePresence>
                {actions && settled && (
                    <motion.div
                        key="actions"
                        data-slot="streaming-response-actions"
                        variants={rowVariants}
                        initial={reduced ? false : 'hidden'}
                        animate="show"
                        exit="hidden"
                        className="-ml-2 mt-2 flex items-center text-muted-foreground pointer-coarse:-ml-3"
                    >
                        <motion.span variants={itemVariants}>
                            <IconButton label={copied ? t('reply.copied') : t('reply.copy')} onClick={copy}>
                                <SwapIcon on={copied} off={<Copy className="size-4" />} onIcon={<Check className="size-4" />} />
                            </IconButton>
                        </motion.span>
                        {onRetry && (
                            <motion.span variants={itemVariants}>
                                <IconButton
                                    label={t('reply.regenerate')}
                                    onClick={() => {
                                        setSpins((n) => n + 1)
                                        onRetry()
                                    }}
                                >
                                    <motion.span
                                        key={spins}
                                        className="grid place-items-center"
                                        initial={spins && !reduced ? { rotate: 0 } : false}
                                        animate={{ rotate: -360 }}
                                        transition={{ type: 'spring', duration: 0.7, bounce: 0.2 }}
                                    >
                                        <RotateCcw className="size-4" />
                                    </motion.span>
                                </IconButton>
                            </motion.span>
                        )}
                        {onFeedback && (['up', 'down'] as const).map((value) => {
                            const active = feedback === value
                            const Icon = value === 'up' ? ThumbsUp : ThumbsDown
                            return (
                                <motion.span key={value} variants={itemVariants}>
                                    <IconButton
                                        label={value === 'up' ? 'Jawaban bagus' : 'Jawaban kurang bagus'}
                                        pressed={active}
                                        onClick={() => vote(value)}
                                        className={active ? 'text-black dark:text-white' : undefined}
                                        style={active && ink ? { color: ink } : undefined}
                                    >
                                        <motion.span
                                            key={String(active)}
                                            className="grid place-items-center"
                                            initial={active && !reduced ? { scale: 0.6, rotate: value === 'up' ? -14 : 14 } : false}
                                            animate={{ scale: 1, rotate: 0 }}
                                            transition={POP}
                                        >
                                            <Icon className="size-4" fill={active ? 'currentColor' : 'none'} fillOpacity={0.2} />
                                        </motion.span>
                                    </IconButton>
                                </motion.span>
                            )
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' }

function renderBlock(block: MarkdownBlock, ctx: Ctx, caret: boolean, final = true): React.ReactNode {
    const inline = (src: string, withCaret: boolean) => {
        const nodes = renderInline(parseInline(src, final), ctx)
        return withCaret ? [...nodes, ctx.caret] : nodes
    }
    const nested = (blocks: MarkdownBlock[], withCaret: boolean) =>
        blocks.map((child, n) => (
            <React.Fragment key={n}>{renderBlock(child, ctx, withCaret && n === blocks.length - 1, final)}</React.Fragment>
        ))

    switch (block.type) {
        case 'code':
            return <FencedCode lang={block.lang} text={block.text} />
        case 'hr':
            return <hr className="my-2" />
        case 'h': {
            const Tag = (['h3', 'h4', 'h5'] as const)[Math.min(block.level, 3) - 1]
            return (
                <Tag className={cn('font-semibold tracking-tight', block.level === 1 ? 'text-xl' : block.level === 2 ? 'text-lg' : 'text-base')}>
                    {inline(block.text, caret)}
                </Tag>
            )
        }
        case 'quote':
            return (
                <blockquote className="flex flex-col gap-3 border-l-2 border-black/15 pl-4 text-black/70 dark:border-white/20 dark:text-white/70">
                    {nested(block.blocks, caret)}
                </blockquote>
            )
        case 'list': {
            const List = block.ordered ? 'ol' : 'ul'
            return (
                <List
                    start={block.ordered && block.start !== 1 ? block.start : undefined}
                    className={cn(
                        'flex flex-col gap-1.5 pl-5 marker:text-muted-foreground',
                        block.ordered ? 'list-decimal marker:tabular-nums' : 'list-disc',
                    )}
                >
                    {block.items.map((item, n) => (
                        <li key={n} className="pl-1 [&>*+*]:mt-1.5">
                            {nested(item, caret && n === block.items.length - 1)}
                        </li>
                    ))}
                </List>
            )
        }
        case 'table': {
            const cell = (n: number) => cn('border-b border-border py-2 pr-6 align-top', ALIGN[block.align[n] ?? 'left'])
            // cells that have not been written yet are empty, so the caret goes after the last one with text
            const lastRow = block.rows.length - 1
            const lastCell = block.rows[lastRow]?.findLastIndex(Boolean)
            return (
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr>
                                {block.header.map((text, n) => (
                                    <th key={n} className={cn(cell(n), 'font-semibold')}>
                                        {inline(text, false)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {block.rows.map((row, r) => (
                                <tr key={r}>
                                    {row.map((text, n) => (
                                        <td key={n} className={cell(n)}>
                                            {inline(text, caret && r === lastRow && n === lastCell)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )
        }
        case 'p':
            return <p>{inline(block.text, caret)}</p>
    }
}

export { StreamingResponse }
export default StreamingResponse
