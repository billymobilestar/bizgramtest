import { prisma } from '@/server/utils/prisma'
import { currentUser } from '@clerk/nextjs/server'

/**
 * Ensure a parent DB User row exists for the given Clerk userId.
 * If the same email was already used by a different user row (dev artifacts),
 * we fall back to a unique placeholder email to satisfy the unique constraint.
 */
export async function ensureDbUser(userId: string) {
  const anyPrisma = prisma as any
  // If your schema does NOT have a User model, safely no-op.
  if (!anyPrisma.user?.findUnique) return null

  // Already have this exact id? return it.
  const byId = await anyPrisma.user.findUnique({ where: { id: userId } })
  if (byId) return byId

  // Try to get a reasonable email from Clerk
  const cu = await currentUser().catch(() => null)
  const email: string | null =
    cu?.emailAddresses?.find(e => e.id === cu.primaryEmailAddressId)?.emailAddress
    ?? cu?.emailAddresses?.[0]?.emailAddress
    ?? null

  // Create user row with this id. If email is already taken, fall back to a unique placeholder.
  try {
    return await anyPrisma.user.create({
      data: {
        id: userId,
        email: email ?? `no-email+${userId}@local.invalid`,
      },
    })
  } catch (e: any) {
    // Prisma P2002 = unique constraint violation
    const isUniqueEmail = e?.code === 'P2002' && (
      e?.meta?.target?.includes?.('email') ||
      String(e?.meta?.target || '').includes('email')
    )

    if (isUniqueEmail) {
      // Someone else already used this email on a different user row.
      // Keep id = userId (critical), and store a distinct placeholder email.
      return await anyPrisma.user.create({
        data: {
          id: userId,
          // keep the original local-part for readability, but ensure uniqueness
          email: `${(email || 'no-email').replace(/@.*/, '')}+${userId}@dup.local`,
        },
      })
    }
    throw e
  }
}