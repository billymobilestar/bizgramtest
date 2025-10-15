'use client'
import { useState } from 'react'
import { api } from '@/app/providers'
import Link from 'next/link'

type Tab = 'universe' | 'communities'

export default function Client() {
  const [tab, setTab] = useState<Tab>('universe')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'hot'|'top'|'new'|'commented'|'trending'>('hot')

  const posts = api.discussions.listPosts.useInfiniteQuery(
    { q, sort, limit: 20 }, { getNextPageParam: (last) => last.nextCursor ?? undefined, enabled: tab === 'universe' }
  )

  const communities = api.discussions.listCommunities.useInfiniteQuery(
    { q, limit: 24 }, { getNextPageParam: (last) => last.nextCursor ?? undefined, enabled: tab === 'communities' }
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
      <div className="space-y-4">
        {/* Search + Sort */}
        <div className="flex items-center gap-2">
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Search discussions, tags, users, communities…"
                 value={q} onChange={e=>setQ(e.target.value)} />
          <select className="border rounded-lg px-2 py-2" value={sort} onChange={e=>setSort(e.target.value as any)}>
            <option value="hot">Hot</option>
            <option value="trending">Trending</option>
            <option value="top">Top</option>
            <option value="commented">Most discussed</option>
            <option value="new">New</option>
          </select>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b pb-2">
          <button className={`px-3 py-1.5 rounded-lg ${tab==='universe'?'bg-black text-white':'border'}`} onClick={()=>setTab('universe')}>Universe</button>
          <button className={`px-3 py-1.5 rounded-lg ${tab==='communities'?'bg-black text-white':'border'}`} onClick={()=>setTab('communities')}>Communities</button>
        </div>

        {/* Composer (keep simple for now) */}
        {tab === 'universe' && <SimpleComposer />}

        {/* Universe feed */}
        {tab === 'universe' && (
          <div className="space-y-3">
            {(posts.data?.pages.flatMap(p=>p.items) ?? []).map(post => (
              <DiscussionCard key={post.id} post={post} />
            ))}
            {posts.isLoading && <div>Loading…</div>}
          </div>
        )}

        {/* Communities tab */}
        {tab === 'communities' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {(communities.data?.pages.flatMap(p=>p.items) ?? []).map(c => (
              <Link key={c.id} href={`/discussions/c/${c.slug}`} className="p-3 rounded-xl border hover:bg-gray-50">
                <div className="font-medium">{c.name}</div>
                {c.topic && <div className="text-xs text-gray-500">{c.topic}</div>}
              </Link>
            ))}
            {communities.isLoading && <div>Loading communities…</div>}
          </div>
        )}
      </div>

      {/* Right rail */}
      <aside className="space-y-3">
        <RightRail />
      </aside>
    </div>
  )
}

function SimpleComposer() {
  const create = api.discussions.createPost.useMutation()
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')

  return (
    <div className="rounded-xl border p-3 space-y-2">
      <input className="w-full border rounded-lg px-3 py-2" placeholder="Title" value={title} onChange={e=>setTitle(e.target.value)} />
      <textarea className="w-full border rounded-lg px-3 py-2" rows={3} placeholder="What’s on your mind?"
                value={text} onChange={e=>setText(e.target.value)} />
      <div className="flex justify-end">
        <button
          onClick={()=>{ if (!text && !title) return; create.mutate({ title: title || undefined, text, kind:'TEXT' }) }}
          className="px-3 py-1.5 rounded-lg bg-black text-white"
          disabled={create.isPending}
        >
          {create.isPending ? 'Posting…' : 'Post to Universe'}
        </button>
      </div>
    </div>
  )
}

function DiscussionCard({ post }: { post: any }) {
  return (
    <div className="rounded-xl border p-4 bg-white">
      <div className="text-sm text-gray-500">{/* author · time · community chip */}</div>
      {post.title && <div className="font-semibold">{post.title}</div>}
      {post.text && <p className="text-sm text-gray-800 mt-1 whitespace-pre-wrap">{post.text}</p>}
      {/* actions row: up/down, comment count, share, save */}
      <div className="mt-2 flex items-center gap-3 text-sm text-gray-600">
        <button>👍</button><span>{post.reactionCount}</span>
        <button>💬</button><span>{post.commentCount}</span>
        <button>↗︎ Share</button>
        <button>🔖 Save</button>
      </div>
    </div>
  )
}

function RightRail() {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border p-3">Recent posts …</div>
      <div className="rounded-xl border p-3">Trending posts …</div>
      <div className="rounded-xl border p-3">Trending communities …</div>
      <div className="rounded-xl border p-3"><a href="/discussions/c/new" className="underline">Create a community</a></div>
    </div>
  )
}