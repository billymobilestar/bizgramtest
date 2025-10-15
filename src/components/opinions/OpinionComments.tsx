'use client'

import { useEffect, useState } from 'react'
import { api } from '@/app/providers'

export default function OpinionComments({ opinionId }: { opinionId: string }) {
  const utils = api.useUtils()
  const [text, setText] = useState('')

  const list = api.opinions.commentsList.useQuery({ id: opinionId, limit: 100 })
  const add = api.opinions.comment.useMutation({
    onSuccess: () => {
      setText('')
      utils.opinions.listNew.invalidate().catch(() => {})
      utils.opinions.listTrending.invalidate().catch(() => {})
      utils.opinions.listHot.invalidate().catch(() => {})
      list.refetch().catch(() => {})
    },
    onError: (e) => alert(String((e as any)?.message || 'Failed to comment')),
  })

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="text-[11px] text-neutral-600">Anonymous comments</div>

      {/* List */}
      <div className="max-h-48 overflow-auto rounded border bg-neutral-50">
        <ul className="divide-y">
          {(list.data?.items ?? []).map((c: any) => (
            <li key={c.id} className="px-3 py-2 text-sm">
              {c.text}
            </li>
          ))}
          {!list.isLoading && !(list.data?.items?.length) && (
            <li className="px-3 py-2 text-sm text-neutral-600">No comments yet.</li>
          )}
        </ul>
      </div>

      {/* Input */}
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write an anonymous comment…"
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <button
          disabled={!text.trim() || add.isPending}
          onClick={() => add.mutate({ id: opinionId, text: text.trim() })}
          className="rounded bg-black px-3 py-2 text-white text-sm disabled:opacity-50"
        >
          {add.isPending ? 'Posting…' : 'Post'}
        </button>
      </div>
    </div>
  )
}