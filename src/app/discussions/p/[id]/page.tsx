'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { api } from '@/app/providers'

export default function DiscussionPermalink() {
  const params = useParams() as { id?: string }
  const id = String(params?.id || '')

  // Try several possible locations for a byId query so this page doesn't break
  // while your API is still in flux.
  const useById = (
    (api as any)?.discussions?.getPostById?.useQuery ||
    (api as any)?.opinions?.getById?.useQuery ||
    (api as any)?.search?.getOpinionById?.useQuery
  ) as undefined | ((args: { id: string }) => { data: any; isLoading: boolean; error?: any })

  const q = id && useById ? useById({ id }) : { data: null, isLoading: false, error: null }
  // Some backends return `{ post }` or `{ opinion }`. Normalize it.
  const raw = (q as any).data
  const data = raw?.post ?? raw?.opinion ?? raw ?? null

  return (
    <main>
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <div className="mb-3">
          <Link href="/discussions" className="text-sm underline">← Back</Link>
        </div>

        {(!id || (q as any).error) && (
          <div className="rounded-xl border p-4 bg-white text-sm">
            {(q as any).error ? 'Failed to load post.' : 'Missing id in route.'}
          </div>
        )}

        {q && (q as any).isLoading ? (
          <div className="rounded-xl border p-4 bg-white text-sm text-neutral-600">Loading…</div>
        ) : !data ? (
          <div className="rounded-xl border p-4 bg-white text-sm">
            Post not found. Wire a by-id query in your tRPC router (e.g. `discussions.getPostById`).
          </div>
        ) : (
          <article className="rounded-xl border p-4 bg-white space-y-3">
            <header className="space-y-1">
              <div className="text-[12px] text-neutral-500">
                {data.community ? (
                  <>In <Link href={`/discussions/c/${data.community.slug}`} className="underline">{data.community.name}</Link></>
                ) : (
                  <>In Universe</>
                )}
                {data.author?.displayName && (
                  <>
                    {' '}• by{' '}
                    <Link href={`/u/${data.author.handle}`} className="underline">{data.author.displayName}</Link>
                  </>
                )}
                {data.createdAt && (
                  <>
                    {' '}• {new Date(data.createdAt).toLocaleString()}
                  </>
                )}
              </div>
              {data.title ? (
                <h1 className="text-xl md:text-2xl font-semibold leading-tight">{data.title}</h1>
              ) : null}
            </header>

            {data.text ? (
              <div className="prose prose-sm max-w-none whitespace-pre-wrap">{data.text}</div>
            ) : null}

            {Array.isArray(data.assets) && data.assets.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {data.assets.map((a: any) => (
                  <img key={a.id || a.url} src={a.url} alt={a.altText || ''} className="rounded-lg border" />
                ))}
              </div>
            )}

            <footer className="pt-2 flex items-center gap-3 text-sm text-neutral-600">
              <button className="px-2 py-1 rounded hover:bg-neutral-100" aria-label="Like">👍</button>
              <span>{data.reactionCount ?? 0}</span>
              <button className="px-2 py-1 rounded hover:bg-neutral-100" aria-label="Comments">💬</button>
              <span>{data.commentCount ?? 0}</span>
              <button className="ml-auto px-2 py-1 rounded hover:bg-neutral-100" aria-label="Share">Share</button>
            </footer>
          </article>
        )}
      </div>
    </main>
  )
}