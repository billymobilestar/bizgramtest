'use client'
import { api } from '@/app/providers'
import { useEffect, useState } from 'react'
import { Heart, MessageCircle } from 'lucide-react'

/**
 * Compact card-style Opinion item.
 * - Variable height by content
 * - Small typography and controls
 * - Image (PHOTO) on top, text below
 * - Poll options as slim buttons
 * - One-like-per-user enforced server-side (button disables if liked)
 */
export default function OpinionCard({
  opinion,
  onOpen,
}: {
  opinion: any
  onOpen?: (id: string) => void
}) {
  const [liked, setLiked] = useState<boolean>(!!opinion.myReact)
  const [likeCount, setLikeCount] = useState<number>(opinion.reactionCount ?? 0)
  const [commentCount, setCommentCount] = useState<number>(opinion.commentCount ?? 0)

  useEffect(() => {
    setLiked(!!opinion.myReact)
    setLikeCount(opinion.reactionCount ?? 0)
    setCommentCount(opinion.commentCount ?? 0)
  }, [opinion.myReact, opinion.reactionCount, opinion.commentCount])

  const [openComments, setOpenComments] = useState(false)
  const utils = api.useUtils()

  const react = api.opinions.toggleLike.useMutation({
    // optimistic update with derived next state (no stale closure)
    onMutate: async () => {
      const next = !liked
      setLiked(next)
      setLikeCount(c => Math.max(0, c + (next ? 1 : -1)))
    },
    onError: () => {
      // revert
      const next = !liked
      setLiked(next)
      setLikeCount(c => Math.max(0, c + (next ? 1 : -1)))
    },
    onSuccess: (data) => {
      if (data && typeof data.likeCount === 'number') setLikeCount(data.likeCount)
      if (data && typeof data.liked === 'boolean') setLiked(data.liked)
      // ensure lists refresh from DB
      Promise.allSettled([
        utils.opinions.listNew.invalidate(),
        utils.opinions.listTrending.invalidate(),
        utils.opinions.listHot.invalidate(),
        utils.opinions.listMine.invalidate(),
      ])
    },
  })

  const vote = api.opinions.vote.useMutation({
    onSuccess: () => {
      utils.opinions.listNew.invalidate().catch(() => {})
      utils.opinions.listTrending.invalidate().catch(() => {})
      utils.opinions.listHot.invalidate().catch(() => {})
    },
  })

  return (
    <article
      onClick={() => onOpen?.(opinion.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen?.(opinion.id)
        }
      }}
      className="cursor-pointer mb-4 w-full rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:shadow-[0_4px_10px_rgba(0,0,0,0.08)] transition-shadow duration-200 overflow-hidden"
    >
      {/* Top media (show if there is an asset, regardless of kind) */}
      {opinion.assets?.[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={opinion.assets[0].url}
          alt={opinion.assets[0].altText ?? ''}
          className="w-full aspect-[4/3] object-cover"
          loading="lazy"
          decoding="async"
        />
      )}

      {/* Body */}
      <div className="p-3">
        {/* No date/time per your spec */}
        {opinion.text && (
          <p className="text-[13px] leading-snug text-neutral-900 whitespace-pre-wrap">
            {opinion.text}
          </p>
        )}

        {/* Poll compact buttons */}
        {opinion.kind === 'POLL' && (
          <div className="mt-2 space-y-1.5" onClick={(e) => e.stopPropagation()}>
            {opinion.pollOptions?.map((opt: any) => (
              <button
                key={opt.id}
                disabled={vote.isPending}
                onClick={(e) => {
                  e.stopPropagation()
                  vote.mutate({ id: opinion.id, optionId: opt.id })
                }}
                className="w-full rounded-md bg-neutral-100 hover:bg-neutral-200 px-3 py-2 text-left text-[13px] disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span>{opt.label}</span>
                  <span className="text-[11px] text-neutral-500 tabular-nums">{opt.count}</span>
                </div>
              </button>
            ))}
            {!!opinion.voteCount && (
              <div className="text-[11px] text-neutral-600 pt-0.5">🗳️ {opinion.voteCount} votes</div>
            )}
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="px-3 pb-3">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                if (react.isPending) return
                react.mutate({ opinionId: opinion.id })
              }}
              aria-pressed={liked}
              title={liked ? 'Unlike' : 'Like'}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12px] transition disabled:opacity-50 ${liked ? 'bg-rose-50 text-rose-600' : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'}`}
              disabled={react.isPending}
            >
              <Heart
                className="h-4 w-4"
                strokeWidth={2}
                // fill the heart when liked to visually indicate state while keeping the outline style
                fill={liked ? 'currentColor' : 'none'}
              />
              <span className="tabular-nums">{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setOpenComments((v) => !v)
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[12px] bg-neutral-100 hover:bg-neutral-200"
              title="Comments"
              aria-pressed={openComments}
            >
              <MessageCircle className="h-4 w-4" strokeWidth={2} />
              <span className="tabular-nums">{commentCount}</span>
            </button>
          </div>
        </div>

        {/* Inline comments (collapsible) */}
        {openComments && (
          <div className="mt-2" onClick={(e) => e.stopPropagation()}>
            <OpinionInlineComments opinionId={opinion.id} />
          </div>
        )}
      </div>
    </article>
  )
}

/** Minimal, scroll-capped comments list to keep card height under control */
function OpinionInlineComments({ opinionId }: { opinionId: string }) {
  const utils = api.useUtils()
  const list = api.opinions.commentsList.useQuery({ id: opinionId, limit: 40 })
  const add = api.opinions.comment.useMutation({
    onMutate: async () => {
      setCommentCount(c => c + 1)
    },
    onError: () => {
      setCommentCount(c => Math.max(0, c - 1))
    },
    onSuccess: () => {
      Promise.allSettled([
        utils.opinions.commentsList.invalidate({ id: opinionId, limit: 40 }),
        utils.opinions.listNew.invalidate(),
        utils.opinions.listTrending.invalidate(),
        utils.opinions.listHot.invalidate(),
        utils.opinions.listMine.invalidate(),
      ])
    },
  })

  const [text, setText] = useState('')

  return (
    <div className="rounded-md bg-neutral-50 p-2 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <div className="max-h-40 overflow-y-auto overscroll-contain rounded-md bg-white shadow-[inset_0_1px_0_rgba(0,0,0,0.03)]" style={{ scrollbarGutter: 'stable' }}>
        <ul className="divide-y">
          {(list.data?.items ?? []).map((c: any) => (
            <li key={c.id} className="px-2 py-2 text-[12px] leading-snug">
              {c.text}
            </li>
          ))}
          {!list.isLoading && !(list.data?.items?.length) && (
            <li className="px-2 py-2 text-[12px] text-neutral-500">No comments yet.</li>
          )}
        </ul>
      </div>

      <div className="mt-2 flex gap-1.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write anonymously…"
          className="w-full rounded-lg border px-2.5 py-1.5 text-[12px]"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            const t = text.trim()
            if (!t || add.isPending) return
            add.mutate({ id: opinionId, text: t })
            setText('')
          }}
          disabled={add.isPending}
          className="rounded-lg bg-black text-white px-2.5 py-1.5 text-[12px] disabled:opacity-50"
        >
          Post
        </button>
      </div>
    </div>
  )
}