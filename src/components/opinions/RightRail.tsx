'use client'

import { api } from '@/app/providers'

export default function RightRail() {
  const trending = api.opinions.listTrending.useQuery({ limit: 5 })
  const hot = api.opinions.listHot.useQuery({ limit: 5 })

  return (
    <aside className="lg:sticky lg:top-20 space-y-6">
      {/* Tip */}
      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <h3 className="font-semibold text-sm">Tip</h3>
        <p className="mt-1 text-xs text-neutral-600">
          <strong>Anonymously ask the world their view.</strong> Create a post, and let the world
          tell you what they think.
        </p>
      </section>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <h3 className="font-semibold text-sm">Trending</h3>
        <ul className="mt-2 space-y-2">
          {(trending.data?.items ?? []).map((op: any) => (
            <li key={op.id} className="text-xs">
              <div className="truncate">
                {op.text || (op.kind === 'PHOTO' ? '📷 Photo' : '🗳️ Poll')}
              </div>
              <div className="text-[11px] text-neutral-600">
                ❤️ {op.reactionCount} · 💬 {op.commentCount} {op.kind === 'POLL' ? `· 🗳️ ${op.voteCount}` : ''}
              </div>
            </li>
          ))}
          {!trending.isLoading && !(trending.data?.items?.length) && (
            <li className="text-xs text-neutral-600">No items.</li>
          )}
        </ul>
      </section>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <h3 className="font-semibold text-sm">Hot</h3>
        <ul className="mt-2 space-y-2">
          {(hot.data?.items ?? []).map((op: any) => (
            <li key={op.id} className="text-xs">
              <div className="truncate">
                {op.text || (op.kind === 'PHOTO' ? '📷 Photo' : '🗳️ Poll')}
              </div>
              <div className="text-[11px] text-neutral-600">
                ❤️ {op.reactionCount} · 💬 {op.commentCount} {op.kind === 'POLL' ? `· 🗳️ ${op.voteCount}` : ''}
              </div>
            </li>
          ))}
          {!hot.isLoading && !(hot.data?.items?.length) && (
            <li className="text-xs text-neutral-600">No items.</li>
          )}
        </ul>
      </section>
    </aside>
  )
}