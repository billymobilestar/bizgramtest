'use client'

import { useEffect, useState } from 'react'
import { api } from '@/app/providers'
import OpinionCard from '@/components/opinions/OpinionCard'

export default function Client() {
  const [cursor, setCursor] = useState<string | null>(null)
  const [items, setItems] = useState<any[]>([])

  const q = api.opinions.listMine.useQuery(
    { limit: 12, cursor: cursor ?? undefined },
    { placeholderData: (p) => p }
  )

  useEffect(() => {
    if (!q.data) return
    setItems(prev => (cursor ? [...prev, ...q.data.items] : q.data.items))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data?.nextCursor])

  return (
    <div className="mx-auto max-w-3xl px-3 sm:px-4 lg:px-6 py-5">
      <h1 className="text-xl md:text-2xl font-semibold tracking-tight mb-3">My Opinions</h1>

      <section className="space-y-3">
        {q.isLoading && <div className="text-sm">Loading…</div>}
        {q.error && <div className="text-sm text-red-600">{String((q.error as any)?.message || 'Error')}</div>}

        {!!items.length && items.map((op: any) => (
          <OpinionCard key={op.id} opinion={op} />
        ))}

        {!q.isLoading && !items.length && <div className="text-sm">You haven’t posted any opinions yet.</div>}

        {q.data?.nextCursor && (
          <div className="pt-1">
            <button
              onClick={() => setCursor(q.data!.nextCursor)}
              disabled={q.isFetching}
              className="rounded border px-3 py-1.5 text-sm disabled:opacity-50"
            >
              {q.isFetching ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}