// src/app/messages/threads.tsx
'use client'

import Link from 'next/link'
import { api } from '@/app/providers'
import { useUser } from '@clerk/nextjs'

export default function Client() {
  const { user, isSignedIn } = useUser()
  const { data, isLoading, error } = api.messages.listThreads.useQuery(
    undefined,
    { retry: 0 }
  )

  if (!isSignedIn) {
    return <p className="text-sm text-neutral-500">Please sign in to view your messages.</p>
  }
  if (isLoading) return <p>Loading…</p>

  if (error) {
    // Surface the real tRPC error so we can fix root cause
    const msg =
      (error as any)?.shape?.message ||
      (error as any)?.message ||
      JSON.stringify(error)
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-700 text-sm">
        <div className="font-medium">Failed to load conversations</div>
        <pre className="whitespace-pre-wrap break-words mt-1">{msg}</pre>
      </div>
    )
  }

  const rows = data?.threads ?? []
  if (!rows.length) return <p>No conversations yet.</p>

  return (
    <ul className="divide-y rounded border">
      {rows.map((t) => {
        const last = t.preview
        const who = t.other?.displayName
          ? t.other.displayName
          : t.other?.handle
          ? `@${t.other.handle}`
          : 'Conversation'

        return (
          <li key={t.id} className="p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium truncate">{who}</div>
              <div className="text-sm text-gray-600 truncate">
                {last || 'No messages yet'}
              </div>
            </div>
            <Link
              href={`/messages/${t.id}`}
              className="shrink-0 rounded-md px-3 py-1.5 text-sm border hover:bg-neutral-50"
            >
              Open
            </Link>
          </li>
        )
      })}
    </ul>
  )
}