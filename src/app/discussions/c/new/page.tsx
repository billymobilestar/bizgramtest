'use client'

import { useState } from 'react'
import { api } from '@/app/providers'
import { useRouter } from 'next/navigation'

export default function CreateCommunityPage() {
  const router = useRouter()
  const create = api.discussions.createCommunity.useMutation({
    onSuccess: (c) => router.push(`/discussions/c/${c.slug}`)
  })

  const [form, setForm] = useState({
    name: '',
    slug: '',
    topic: '',
    tags: '' as string, // comma-separated
    avatarUrl: '',
    coverUrl: '',
    about: '',
  })

  return (
    <main>
      <div className="max-w-xl mx-auto p-4 md:p-6">
        <h1 className="text-2xl font-semibold mb-4">Create a community</h1>
        <div className="space-y-3 rounded-xl border p-4 bg-white">
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Name" value={form.name}
                 onChange={(e)=>setForm(f=>({...f, name: e.target.value}))} />
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Slug (letters, numbers, hyphens)" value={form.slug}
                 onChange={(e)=>setForm(f=>({...f, slug: e.target.value.toLowerCase()}))} />
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Topic (optional)" value={form.topic}
                 onChange={(e)=>setForm(f=>({...f, topic: e.target.value}))} />
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Tags (comma separated)" value={form.tags}
                 onChange={(e)=>setForm(f=>({...f, tags: e.target.value}))} />
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Avatar URL (optional)" value={form.avatarUrl}
                 onChange={(e)=>setForm(f=>({...f, avatarUrl: e.target.value}))} />
          <input className="border rounded-lg px-3 py-2 w-full" placeholder="Cover URL (optional)" value={form.coverUrl}
                 onChange={(e)=>setForm(f=>({...f, coverUrl: e.target.value}))} />
          <textarea className="border rounded-lg px-3 py-2 w-full" rows={4} placeholder="About (optional)"
                    value={form.about} onChange={(e)=>setForm(f=>({...f, about: e.target.value}))} />
          <div className="flex justify-end">
            <button
              className="px-3 py-1.5 rounded-lg bg-black text-white disabled:opacity-50"
              disabled={!form.name || !form.slug || create.isPending}
              onClick={()=>{
                create.mutate({
                  name: form.name,
                  slug: form.slug,
                  topic: form.topic || undefined,
                  tags: form.tags.split(',').map(s=>s.trim()).filter(Boolean),
                  avatarUrl: form.avatarUrl || undefined,
                  coverUrl: form.coverUrl || undefined,
                  about: form.about || undefined,
                })
              }}
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}