'use client'

import { useState } from 'react'
import { api } from '@/app/providers'
import { useRouter } from 'next/navigation'

export default function NewDiscussionPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'text'|'link'|'code'|'poll'>('text')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [code, setCode] = useState('')
  const [tags, setTags] = useState('')
  const [community, setCommunity] = useState('') // slug or empty => Universe
  const [poll, setPoll] = useState<string>('')
  const [pollOptions, setPollOptions] = useState<string[]>([])

  const create = api.discussions.createPost.useMutation({
    onSuccess: (p) => {
      router.push(community ? `/discussions/c/${community}` : '/discussions')
    }
  })

  const myCommunities = api.discussions.listCommunities.useInfiniteQuery(
    { q: '', limit: 50 },
    { getNextPageParam: (last) => last.nextCursor ?? undefined }
  )
  const communities = myCommunities.data?.pages.flatMap(p=>p.items) ?? []

  const canPost =
    (tab === 'text' && (!!text || !!title)) ||
    (tab === 'link' && !!link) ||
    (tab === 'code' && !!code) ||
    (tab === 'poll' && pollOptions.length >= 2)

  return (
    <main>
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <h1 className="text-2xl font-semibold mb-4">Create a post</h1>

        <div className="rounded-xl border bg-white p-4 space-y-3">
          {/* Community selector */}
          <div className="flex gap-2">
            <select className="border rounded-lg px-2 py-2"
                    value={community} onChange={(e)=>setCommunity(e.target.value)}>
              <option value="">Post to Universe</option>
              {communities.map(c => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <input
              className="border rounded-lg px-3 py-2 flex-1"
              placeholder="Tags (comma separated)"
              value={tags}
              onChange={(e)=>setTags(e.target.value)}
            />
          </div>

          {/* Tabs */}
          <div className="flex gap-2">
            {(['text','link','code','poll'] as const).map(t => (
              <button
                key={t}
                className={`px-3 py-1.5 rounded-lg ${tab===t?'bg-black text-white':'border'}`}
                onClick={()=>setTab(t)}
              >
                {t.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Bodies */}
          {tab !== 'poll' && (
            <input className="border rounded-lg px-3 py-2 w-full" placeholder="Title (optional)"
                   value={title} onChange={(e)=>setTitle(e.target.value)} />
          )}
          {tab === 'text' && (
            <textarea className="border rounded-lg px-3 py-2 w-full" rows={6}
                      placeholder="Write something…" value={text} onChange={(e)=>setText(e.target.value)} />
          )}
          {tab === 'link' && (
            <input className="border rounded-lg px-3 py-2 w-full"
                   placeholder="https://example.com" value={link} onChange={(e)=>setLink(e.target.value)} />
          )}
          {tab === 'code' && (
            <textarea className="border rounded-lg px-3 py-2 w-full font-mono" rows={10}
                      placeholder="// paste code…" value={code} onChange={(e)=>setCode(e.target.value)} />
          )}
          {tab === 'poll' && (
            <div className="space-y-2">
              <input className="border rounded-lg px-3 py-2 w-full" placeholder="Poll question"
                     value={poll} onChange={(e)=>setPoll(e.target.value)} />
              <PollEditor options={pollOptions} setOptions={setPollOptions} />
            </div>
          )}

          <div className="flex justify-end">
            <button
              className="px-3 py-1.5 rounded-lg bg-black text-white disabled:opacity-50"
              disabled={!canPost || create.isPending}
              onClick={()=>{
                const payload: any = {
                  communitySlug: community || undefined,
                  title: title || undefined,
                  tags: tags.split(',').map(s=>s.trim()).filter(Boolean),
                }
                if (tab==='text') { payload.kind='TEXT'; payload.text=text }
                if (tab==='link') { payload.kind='TEXT'; payload.link=link }
                if (tab==='code') { payload.kind='TEXT'; payload.code=code }
                if (tab==='poll') { payload.kind='POLL'; payload.text=poll; payload.pollOptions=pollOptions }
                create.mutate(payload)
              }}
            >
              {create.isPending ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}

function PollEditor({ options, setOptions }: { options: string[]; setOptions: (x: string[]) => void }) {
  const [val, setVal] = useState('')
  return (
    <div>
      <div className="flex gap-2">
        <input className="border rounded-lg px-3 py-2 flex-1"
               placeholder="Add option and press Enter"
               value={val}
               onChange={(e)=>setVal(e.target.value)}
               onKeyDown={(e)=>{
                 if (e.key==='Enter' && val.trim()) {
                   setOptions([...options, val.trim()])
                   setVal('')
                 }
               }}
        />
        <button className="px-3 py-1.5 rounded-lg border" onClick={()=>{
          if (val.trim()) { setOptions([...options, val.trim()]); setVal('') }
        }}>Add</button>
      </div>
      {options.length>0 && (
        <ul className="mt-2 list-disc list-inside text-sm text-gray-700">
          {options.map((o,i)=>(
            <li key={i} className="flex items-center gap-2">
              <span className="flex-1">{o}</span>
              <button className="text-xs underline" onClick={()=>{
                setOptions(options.filter((_,idx)=>idx!==i))
              }}>remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}