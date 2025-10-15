// src/app/account/experience/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import ExperienceEditor from '@/components/profile/ExperienceEditor'

export const metadata = { title: 'Add experience • BizGram' }

export default async function ExperiencePage() {
  const { userId } = await auth()
  if (!userId) {
    redirect('/sign-in?redirect_url=/account/experience')
  }

  return (
    <main>
      <div className="max-w-3xl mx-auto p-6">
        <div className="mb-4">
          <h1 className="text-2xl font-semibold">Add your work history</h1>
          <p className="text-sm text-neutral-600">
            Add roles, companies, dates and a short description. You can edit or remove entries any time.
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Your experience appears on your public profile under <strong>Work history</strong>.
          </p>
        </div>

        {/* Client component handles create/update/delete + list */}
        <ExperienceEditor />
      </div>
    </main>
  )
}