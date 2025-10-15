'use client'

import { api } from '@/app/providers'
import { useEffect, useState } from 'react'

export default function OpinionModal({ openId, onClose }: { openId: string | null; onClose: () => void }) {
  const isOpen = !!openId
  const id = openId ?? ''

  const { data, isLoading, error } = api.opinions.getById.useQuery(
    { id },
    { enabled: isOpen, refetchOnWindowFocus: false }
  )

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  // Show media column only when a photo exists
  const hasMedia = data?.kind === 'PHOTO' && !!data.assets?.[0]

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl md:max-w-4xl bg-white rounded-xl overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {isLoading && <div className="p-6">Loading…</div>}
        {error && <div className="p-6 text-red-600">{String((error as any)?.message || 'Failed to load')}</div>}
        {data && (
          <div className={hasMedia ? 'grid md:grid-cols-[minmax(280px,1fr)_1.2fr]' : 'block'}>
            {hasMedia && (
              <div className="relative bg-gray-100 md:min-h-[420px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data!.assets![0]!.url}
                  alt={data!.assets![0]!.altText ?? ''}
                  className="w-full h-full object-cover max-h-[70vh]"
                />
              </div>
            )}

            <div className={`p-4 space-y-3 ${hasMedia ? 'max-h-[70vh] overflow-y-auto' : ''}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Opinion</h2>
                <button
                  onClick={onClose}
                  className="rounded-full px-2 py-1 text-xs bg-neutral-100 hover:bg-neutral-200 md:px-2.5 md:py-1.5 md:text-sm"
                >
                  Close
                </button>
              </div>

              {data.text && <p className="text-sm whitespace-pre-wrap">{data.text}</p>}

              {data.kind === 'POLL' && (
                <div className="space-y-1.5">
                  {data.pollOptions?.map((opt: any) => (
                    <div key={opt.id} className="flex items-center justify-between rounded-md bg-neutral-50 px-3 py-2 text-sm">
                      <span>{opt.label}</span>
                      <span className="text-xs text-neutral-500">{opt.count}</span>
                    </div>
                  ))}
                  {!!data.voteCount && (
                    <div className="text-xs text-neutral-600 pt-0.5">🗳️ {data.voteCount} votes</div>
                  )}
                </div>
              )}

              <div className="text-xs text-neutral-500">{new Date(data.createdAt).toLocaleString()}</div>

              <div className="pt-2">
                <h3 className="font-semibold mb-2">Comments ({data.commentCount ?? 0})</h3>
                <OpinionModalComments opinionId={data.id} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function OpinionModalComments({ opinionId }: { opinionId: string }) {
  const utils = api.useUtils()
  const list = api.opinions.commentsList.useQuery({ id: opinionId, limit: 100 })
  const add = api.opinions.comment.useMutation({
    onSuccess: () => {
      utils.opinions.commentsList.invalidate({ id: opinionId, limit: 100 }).catch(() => {})
      utils.opinions.getById.invalidate({ id: opinionId }).catch(() => {})
    },
  })

  const [text, setText] = useState('')

  return (
    <div className="rounded-md bg-neutral-50 p-2 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <div className="max-h-56 overflow-auto rounded-md bg-white shadow-[inset_0_1px_0_rgba(0,0,0,0.03)]">
        <ul className="divide-y">
          {(list.data?.items ?? []).map((c: any) => (
            <li key={c.id} className="px-2 py-2 text-[13px] leading-snug">{c.text}</li>
          ))}
          {!list.isLoading && !(list.data?.items?.length) && (
            <li className="px-2 py-2 text-[13px] text-neutral-500">No comments yet.</li>
          )}
        </ul>
      </div>

      <div className="mt-2 flex gap-1.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write anonymously…"
          className="w-full rounded-lg border px-2.5 py-1.5 text-[13px]"
        />
        <button
          onClick={() => {
            const t = text.trim()
            if (!t) return
            add.mutate({ id: opinionId, text: t })
            setText('')
          }}
          disabled={add.isPending}
          className="rounded-lg bg-black text-white px-2.5 py-1.5 text-[13px] disabled:opacity-50"
        >
          Post
        </button>
      </div>
    </div>
  )
}