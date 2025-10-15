'use client'

import { useState } from 'react'
import UniverseClient from './universe/client'
import CommunitiesPage from './communities/page'

export default function Client() {
  const [tab, setTab] = useState<'universe' | 'communities'>('universe')

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2 border-b pb-2">
        <button
          className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
            tab === 'universe' ? 'bg-black text-white' : 'border text-neutral-700'
          }`}
          onClick={() => setTab('universe')}
        >
          Universe
        </button>
        <button
          className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
            tab === 'communities' ? 'bg-black text-white' : 'border text-neutral-700'
          }`}
          onClick={() => setTab('communities')}
        >
          Communities
        </button>
      </div>

      {/* Tab content */}
      <div>
        {tab === 'universe' ? (
          <UniverseClient />
        ) : (
          <CommunitiesPage />
        )}
      </div>
    </div>
  )
}