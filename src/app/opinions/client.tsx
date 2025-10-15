'use client'

import { useEffect, useState } from 'react'
import { api } from '@/app/providers'
import OpinionComposer from '@/components/opinions/OpinionComposer'
import OpinionCard from '@/components/opinions/OpinionCard'
import RightRail from '@/components/opinions/RightRail'
import OpinionModal from '@/components/opinions/OpinionModal'

type Tab = 'new' | 'trending' | 'hot'

export default function Client() {
  const [tab, setTab] = useState<Tab>('new')
  const [cursor, setCursor] = useState<string | null>(null)
  const [items, setItems] = useState<any[]>([])
  const [openId, setOpenId] = useState<string | null>(null)

  const qNew = api.opinions.listNew.useQuery(
    { limit: 12, cursor: cursor ?? undefined },
    { enabled: tab === 'new', placeholderData: (p) => p, refetchOnWindowFocus: false }
  )
  const qTrend = api.opinions.listTrending.useQuery(
    { limit: 12, cursor: cursor ?? undefined },
    { enabled: tab === 'trending', placeholderData: (p) => p, refetchOnWindowFocus: false }
  )
  const qHot = api.opinions.listHot.useQuery(
    { limit: 12, cursor: cursor ?? undefined },
    { enabled: tab === 'hot', placeholderData: (p) => p, refetchOnWindowFocus: false }
  )
  // Realtime updates: listen for SSE pokes and refresh the active tab
  useEffect(() => {
    const es = new EventSource('/api/realtime/stream')

    const onPoke = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { channel?: string; payload?: any }
        if (!data?.channel) return
        if (data.channel === 'opinions:new' || data.channel === 'opinions:update') {
          // Reset pagination and refetch the current tab
          setCursor(null)
          if (tab === 'new') qNew.refetch()
          else if (tab === 'trending') qTrend.refetch()
          else qHot.refetch()
        }
      } catch {}
    }

    es.addEventListener('poke', onPoke)
    return () => {
      es.removeEventListener('poke', onPoke)
      es.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])
  const q = tab === 'new' ? qNew : tab === 'trending' ? qTrend : qHot

  useEffect(() => { setCursor(null); setItems([]) }, [tab])
  useEffect(() => {
    if (!q.data) return
    setItems(prev => (cursor ? [...prev, ...q.data.items] : q.data.items))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data?.nextCursor])

  // …imports and state remain the same…

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-4 lg:px-6 py-5">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
        <div>
          <header className="mb-3">
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight">Opinions</h1>
            <p className="text-xs text-neutral-600">
              Ask the world—anonymously. Text, photo, or poll. Others can react and comment anonymously too.
            </p>
          </header>

          <details className="mt-2 rounded-md border bg-white shadow-sm">
            <summary className="list-none cursor-pointer px-3 py-2 text-sm flex items-center justify-between">
              <span className="font-medium">Ask anonymously…</span>
              <span className="text-xs text-neutral-500">Open</span>
            </summary>
            <div className="p-3 border-t">
              <OpinionComposer />
            </div>
          </details>

          <div className="mt-3 flex gap-2">
            <button onClick={() => setTab('new')} className={`px-3 py-1.5 rounded border text-sm ${tab === 'new' ? 'bg-black text-white' : ''}`}>New</button>
            <button onClick={() => setTab('trending')} className={`px-3 py-1.5 rounded border text-sm ${tab === 'trending' ? 'bg-black text-white' : ''}`}>Trending</button>
            <button onClick={() => setTab('hot')} className={`px-3 py-1.5 rounded border text-sm ${tab === 'hot' ? 'bg-black text-white' : ''}`}>Hot</button>
          </div>

          {/* 🔥 Cards grid */}
          <section className="mt-3">
            {q.isLoading && <div className="text-sm">Loading…</div>}
            {q.error && <div className="text-sm text-red-600">{String((q.error as any)?.message || 'Error')}</div>}

            {!!items.length && (
              <div className="space-y-4">
                {items.map((op: any) => (
                  <OpinionCard key={op.id} opinion={op} onOpen={setOpenId} />
                ))}
              </div>
            )}

            {!q.isLoading && !items.length && <div className="text-sm">No opinions yet.</div>}

            {q.data?.nextCursor && (
              <div className="pt-3">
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
          <OpinionModal openId={openId} onClose={() => setOpenId(null)} />
        </div>

        <RightRail />
      </div>
    </div>
  )}