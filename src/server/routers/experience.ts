import { router, publicProcedure, protectedProcedure } from '@/server/trpc'
import { prisma } from '@/server/utils/prisma'
import { z } from '@/lib/zod'
import { ensureDbUser } from '@/server/utils/ensureDbUser'

// Shared select to keep payloads light
const expSelect = {
  id: true,
  role: true,
  company: true,
  location: true,
  startDate: true,
  endDate: true,
  current: true,
  description: true,
  links: true,
  tags: true,
  order: true,
} as const

const BaseInput = z.object({
  role: z.string().min(2).max(100),
  company: z.string().min(2).max(120),
  location: z.string().max(120).optional().nullable(),
  startDate: z.string().or(z.date()),      // send ISO string from client
  endDate: z.string().or(z.date()).optional().nullable(),
  current: z.boolean().default(false),
  description: z.string().max(800).optional().nullable(),
  links: z.array(z.string().url()).max(5).default([]),
  tags: z.array(z.string().min(1).max(30)).max(10).default([]),
})

// Ensure a Profile exists for this user (and create a minimal one if missing)
async function ensureProfileFor(userId: string) {
  // If your schema has a User table, ensure it too (safe no-op if absent)
  await ensureDbUser(userId).catch(() => null)

  let prof = await prisma.profile.findUnique({ where: { userId } })
  if (!prof) {
    const base = `user_${userId.slice(0, 6)}`
    let handle = base
    for (let i = 1; i <= 100; i++) {
      const exists = await prisma.profile.findUnique({ where: { handle } })
      if (!exists) break
      handle = `${base}${i}`
    }
    prof = await prisma.profile.create({
      data: { userId, handle, displayName: handle, profession: 'Creator' },
    })
  }
  return prof
}

export const experienceRouter = router({
  // Public: list by profile handle for profile pages
  listByHandle: publicProcedure
    .input(z.object({ handle: z.string().min(1) }))
    .query(async ({ input }) => {
      const profile = await prisma.profile.findUnique({
        where: { handle: input.handle },
        select: { id: true },
      })
      if (!profile) return []
      return prisma.workExperience.findMany({
        where: { profileId: profile.id },
        select: expSelect,
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      })
    }),

  // Private: list my experiences (for editor)
  listMine: protectedProcedure.query(async ({ ctx }) => {
    const me = await ensureProfileFor(ctx.userId!)
    return prisma.workExperience.findMany({
      where: { profileId: me.id },
      select: expSelect,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    })
  }),

  create: protectedProcedure
    .input(BaseInput.extend({ order: z.number().int().min(0).default(0) }))
    .mutation(async ({ ctx, input }) => {
      const me = await ensureProfileFor(ctx.userId!)

      // Compute next order on the server to avoid collisions
      const agg = await prisma.workExperience.aggregate({
        where: { profileId: me.id },
        _max: { order: true },
      })
      const nextOrder = (agg._max.order ?? -1) + 1

      const current = !!input.current
      const start = input.startDate instanceof Date ? input.startDate : new Date(input.startDate as any)
      const end = current ? null : (input.endDate ? (input.endDate instanceof Date ? input.endDate : new Date(input.endDate as any)) : null)

      return prisma.workExperience.create({
        data: {
          profileId: me.id,
          role: input.role,
          company: input.company,
          location: input.location ?? null,
          startDate: start,
          endDate: end,
          current,
          description: input.description ?? null,
          links: input.links ?? [],
          tags: input.tags ?? [],
          order: nextOrder,
        },
        select: expSelect,
      })
    }),

  update: protectedProcedure
    .input(z.object({ id: z.string(), data: BaseInput.partial().extend({ order: z.number().int().min(0).optional() }) }))
    .mutation(async ({ ctx, input }) => {
      // ensure ownership
      const owned = await prisma.workExperience.findFirst({
        where: { id: input.id, profile: { userId: ctx.userId! } },
        select: { id: true },
      })
      if (!owned) throw new Error('Not found')

      const d = input.data
      return prisma.workExperience.update({
        where: { id: input.id },
        data: {
          ...(d.role !== undefined ? { role: d.role } : {}),
          ...(d.company !== undefined ? { company: d.company } : {}),
          ...(d.location !== undefined ? { location: d.location ?? null } : {}),
          ...(d.startDate !== undefined ? { startDate: (d.startDate instanceof Date ? d.startDate : new Date(d.startDate as any)) } : {}),
          // If "current" is explicitly set true, force endDate to null
          ...(d.current !== undefined ? (d.current ? { current: true, endDate: null } : { current: false }) : {}),
          ...(d.endDate !== undefined && d.current !== true ? { endDate: d.endDate ? (d.endDate instanceof Date ? d.endDate : new Date(d.endDate as any)) : null } : {}),
          ...(d.description !== undefined ? { description: d.description ?? null } : {}),
          ...(d.links !== undefined ? { links: d.links } : {}),
          ...(d.tags !== undefined ? { tags: d.tags } : {}),
          ...(d.order !== undefined ? { order: d.order } : {}),
        },
        select: expSelect,
      })
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // ensure ownership
      const owned = await prisma.workExperience.findFirst({
        where: { id: input.id, profile: { userId: ctx.userId! } },
        select: { id: true },
      })
      if (!owned) throw new Error('Not found')
      await prisma.workExperience.delete({ where: { id: input.id } })
      return { ok: true }
    }),
})