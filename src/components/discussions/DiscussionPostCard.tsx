'use client'
import { useMemo, useState } from 'react'
import { Heart, MessageSquare, Share2, Bookmark } from 'lucide-react'

export type DiscussionPost = {
  id: string
  title: string
  text?: string | null
  createdAt: string | Date
  author: { id: string; name: string; handle?: string; avatarUrl?: string | null }
  community?: { id: string; name: string; slug: string } | null
  tags?: string[]
  likeCount?: number
  commentCount?: number
  saved?: boolean
  liked?: boolean
}

export default function DiscussionPostCard({
  post,
  onLike,
  onSave,
  onShare,
  onOpen,
}: {
  post: DiscussionPost
  onLike?: (id: string, next: boolean) => Promise<void> | void
  onSave?: (id: string, next: boolean) => Promise<void> | void
  onShare?: (id: string) => void
  onOpen?: (id: string) => void
}) {
  const created = useMemo(
    () => new Date(post.createdAt),
    [post.createdAt]
  )
  const [liked, setLiked] = useState(!!post.liked)
  const [saved, setSaved] = useState(!!post.saved)
  const [likeCount, setLikeCount] = useState(post.likeCount ?? 0)
  const [commentCount] = useState(post.commentCount ?? 0)

  function toggleLike() {
    const next = !liked
    setLiked(next)
    setLikeCount((n) => (next ? n + 1 : Math.max(0, n - 1)))
    onLike?.(post.id, next)
  }
  function toggleSave() {
    const next = !saved
    setSaved(next)
    onSave?.(post.id, next)
  }

  return (
    <article className="rounded-lg border bg-white p-3 text-sm">
      <header className="mb-1 flex items-center gap-2">
        <div className="h-7 w-7 overflow-hidden rounded-full bg-neutral-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {post.author.avatarUrl ? <img src={post.author.avatarUrl} alt="" className="h-full w-full object-cover" /> : null}
        </div>
        <div className="min-w-0">
          <div className="truncate font-medium">
            {post.author.name}
            {post.author.handle ? (
              <span className="text-neutral-500"> @{post.author.handle}</span>
            ) : null}
          </div>
          <div className="text-xs text-neutral-500">
            {created.toLocaleString(undefined, { month: 'short', day: 'numeric' })} •{' '}
            {post.community?.name ? post.community.name : 'Universe'}
          </div>
        </div>
      </header>

      <h3
        className="cursor-pointer text-[15px] font-semibold"
        onClick={() => onOpen?.(post.id)}
      >
        {post.title}
      </h3>
      {post.text && <p className="mt-1 text-[13px] leading-snug text-neutral-800 whitespace-pre-wrap">{post.text}</p>}

      {!!(post.tags?.length) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {post.tags!.map((t) => (
            <span key={t} className="rounded-full bg-neutral-50 px-2 py-0.5 text-[11px]">#{t}</span>
          ))}
        </div>
      )}

      <footer className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={toggleLike} className="inline-flex items-center gap-1 text-neutral-700 hover:text-black">
            <Heart size={16} className={liked ? 'fill-current' : ''} />
            <span className="text-xs">{likeCount}</span>
          </button>
          <button onClick={() => onOpen?.(post.id)} className="inline-flex items-center gap-1 text-neutral-700 hover:text-black">
            <MessageSquare size={16} />
            <span className="text-xs">{commentCount}</span>
          </button>
          <button onClick={() => onShare?.(post.id)} className="inline-flex items-center gap-1 text-neutral-700 hover:text-black">
            <Share2 size={16} />
            <span className="text-xs">Share</span>
          </button>
        </div>
        <button onClick={toggleSave} className="inline-flex items-center gap-1 text-neutral-700 hover:text-black">
          <Bookmark size={16} className={saved ? 'fill-current' : ''} />
          <span className="text-xs">{saved ? 'Saved' : 'Save'}</span>
        </button>
      </footer>
    </article>
  )
}