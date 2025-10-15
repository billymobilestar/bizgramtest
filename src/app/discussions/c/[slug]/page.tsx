// src/app/discussions/c/[slug]/page.tsx
import Client from './client'

/**
 * Server component for a community page.
 * ✅ Fixes passing a Promise down to a Client Component.
 * We await `params` here and pass a plain `slug` string instead.
 */
export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  return (
    <main>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        <Client slug={slug} />
      </div>
    </main>
  )
}