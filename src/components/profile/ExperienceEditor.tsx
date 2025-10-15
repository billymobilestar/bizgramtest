'use client'

import { useState } from 'react'
import { api } from '@/app/providers'

export default function ExperienceEditor() {
  const utils = api.useUtils()

  // Query my experiences
  const list = api.experience.listMine.useQuery()

  // Mutations
  const create = api.experience.create.useMutation({
    onSuccess: () => utils.experience.listMine.invalidate(),
  })
  const remove = api.experience.remove.useMutation({
    onSuccess: () => utils.experience.listMine.invalidate(),
  })

  // Form state
  const [form, setForm] = useState({
    role: '',
    company: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    description: '',
    links: '',
    tags: '',
  })

  return (
    <section className="space-y-4">
      {/* Add new */}
      <div className="rounded-md bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)] space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            className="rounded-md border px-3 py-2 text-sm"
            placeholder="Role / Title"
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
          />
          <input
            className="rounded-md border px-3 py-2 text-sm"
            placeholder="Company"
            value={form.company}
            onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
          />
          <input
            className="rounded-md border px-3 py-2 text-sm"
            placeholder="Location (optional)"
            value={form.location}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              className="rounded-md border px-3 py-2 text-sm"
              placeholder="Start"
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
            />
            <input
              type="date"
              className="rounded-md border px-3 py-2 text-sm"
              placeholder="End"
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              disabled={form.current}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.current}
              onChange={(e) => setForm((f) => ({ ...f, current: e.target.checked }))}
            />
            Currently working here
          </label>
          <input
            className="rounded-md border px-3 py-2 text-sm"
            placeholder="Tags (comma separated)"
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
          />
          <input
            className="rounded-md border px-3 py-2 text-sm"
            placeholder="Links (comma separated URLs)"
            value={form.links}
            onChange={(e) => setForm((f) => ({ ...f, links: e.target.value }))}
          />
        </div>

        <textarea
          className="mt-2 w-full rounded-md border px-3 py-2 text-sm"
          rows={3}
          placeholder="Brief description (optional)"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />

        <div className="flex justify-end">
          <button
            onClick={() => {
              if (!form.role || !form.company || !form.startDate) return
              create.mutate({
                role: form.role,
                company: form.company,
                location: form.location || null,
                startDate: form.startDate, // ISO yyyy-mm-dd
                endDate: form.current ? null : form.endDate || null,
                current: !!form.current,
                description: form.description || null,
                tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
                links: form.links.split(',').map((s) => s.trim()).filter(Boolean),
                order: list.data?.length ?? 0, // server also computes order
              })
              setForm({
                role: '',
                company: '',
                location: '',
                startDate: '',
                endDate: '',
                current: false,
                description: '',
                links: '',
                tags: '',
              })
            }}
            className="rounded-md bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
            disabled={create.isPending}
          >
            {create.isPending ? 'Adding…' : 'Add experience'}
          </button>
        </div>
      </div>

      {/* Existing */}
      <ul className="space-y-3">
        {(list.data ?? []).map((x) => (
          <li key={x.id} className="rounded-md bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium">{x.role}</div>
                <div className="text-sm text-neutral-700">
                  {x.company}
                  {x.location ? ` · ${x.location}` : ''}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => remove.mutate({ id: x.id })}
                  className="rounded-md bg-neutral-100 px-2.5 py-1.5 text-sm hover:bg-neutral-200 disabled:opacity-50"
                  disabled={remove.isPending}
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}