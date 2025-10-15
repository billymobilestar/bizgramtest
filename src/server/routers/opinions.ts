// src/server/routers/opinions.ts
import { router, protectedProcedure, publicProcedure } from '@/server/trpc'
import { prisma } from '@/server/utils/prisma'
import { z } from '@/lib/zod'

const baseSelect = {
  id: true,
  kind: true,           // 'TEXT' | 'PHOTO' | 'POLL'
  text: true,
  createdAt: true,
  // media
  assets: {
    select: { id: true, url: true, altText: true },
    orderBy: { id: 'asc' as const },
  },
  // poll
  pollOptions: {
    select: { id: true, label: true },
    orderBy: { createdAt: 'asc' as const },
  },
} as const

export const opinionsRouter = router({
  // ──────────────────────────
  // Create (anonymous post)
  // ──────────────────────────
  create: protectedProcedure
    .input(
      z.object({
        kind: z.enum(['TEXT', 'PHOTO', 'POLL']),
        text: z.string().max(2000).optional().nullable(),
        // Optional attachments
        assets: z
          .array(
            z.object({
              url: z.string().url(),
              altText: z.string().optional().nullable(),
            })
          )
          .optional(),
        // Optional poll
        pollOptions: z.array(z.string().min(1)).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = (ctx as any).userId as string

      const created = await prisma.opinion.create({
        data: {
          kind: input.kind,
          text: input.text ?? null,
          authorUserId: userId, // kept for moderation; UI remains anonymous
          assets: input.assets && input.assets.length
            ? {
                create: input.assets.map((a) => ({ url: a.url, altText: a.altText ?? null })),
              }
            : undefined,
          pollOptions: input.pollOptions && input.pollOptions.length
            ? { create: input.pollOptions.map((label) => ({ label })) }
            : undefined,
        },
        select: baseSelect,
      })

      return created
    }),

  // ──────────────────────────
  // Single item
  // ──────────────────────────
  getById: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const userId = (ctx as any).userId ?? null

      const opinion = await prisma.opinion.findUnique({
        where: { id: input.id },
        select: baseSelect,
      })
      if (!opinion) throw new Error('Opinion not found')

      const [commentCount, reactionCount, myReact, voteCounts] = await Promise.all([
        prisma.opinionComment.count({ where: { opinionId: input.id } }),
        prisma.opinionReaction.count({ where: { opinionId: input.id } }),
        userId
          ? prisma.opinionReaction.findFirst({
              where: { opinionId: input.id, userId },
              select: { id: true },
            })
          : null,
        opinion.kind === 'POLL'
          ? prisma.opinionVote.groupBy({
              by: ['optionId'],
              where: { opinionId: input.id },
              _count: { optionId: true },
            })
          : [],
      ])

      // merge poll counts back onto options
      const pollCountMap = new Map<string, number>()
      for (const row of voteCounts as any[]) {
        pollCountMap.set(row.optionId, row._count.optionId)
      }

      const pollOptions =
        opinion.kind === 'POLL'
          ? opinion.pollOptions.map((o) => ({
              ...o,
              count: pollCountMap.get(o.id) ?? 0,
            }))
          : undefined

      const voteCount =
        opinion.kind === 'POLL'
          ? Array.from(pollCountMap.values()).reduce((a, b) => a + b, 0)
          : undefined

      return {
        ...opinion,
        pollOptions,
        voteCount,
        commentCount,
        reactionCount,
        myReact: !!myReact,
      }
    }),

  // ──────────────────────────
  // Lists (New / Trending / Hot)
  // ──────────────────────────
  listNew: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(12), cursor: z.string().nullish() }))
    .query(async ({ input }) => {
      const items = await prisma.opinion.findMany({
        where: {},
        select: {
          id: true,
          kind: true,
          text: true,
          createdAt: true,
          assets: { select: { id: true, url: true, altText: true }, orderBy: { id: 'asc' as const } },
        },
        orderBy: { createdAt: 'desc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      })
      const hasMore = items.length > input.limit
      const slice = hasMore ? items.slice(0, input.limit) : items
      return { items: slice, nextCursor: hasMore ? slice[slice.length - 1]!.id : null }
    }),

  listTrending: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(12), cursor: z.string().nullish() }))
    .query(async ({ input }) => {
      // very simple heuristic: latest 24h, many reactions/comments first
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const items = await prisma.opinion.findMany({
        where: { createdAt: { gt: since } },
        select: {
          id: true,
          kind: true,
          text: true,
          createdAt: true,
          assets: { select: { id: true, url: true, altText: true }, orderBy: { id: 'asc' as const } },
          _count: {
            select: { reactions: true, comments: true },
          },
        },
        orderBy: [
          { reactions: { _count: 'desc' } as any },
          { comments: { _count: 'desc' } as any },
          { createdAt: 'desc' as const },
        ],
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      })
      const hasMore = items.length > input.limit
      const slice = hasMore ? items.slice(0, input.limit) : items
      // strip _count for client shape consistency (optional)
      const clean = slice.map(({ _count, ...r }) => ({
        ...r,
        reactionCount: _count?.reactions ?? 0,
        commentCount: _count?.comments ?? 0,
      }))
      return { items: clean, nextCursor: hasMore ? slice[slice.length - 1]!.id : null }
    }),

  listHot: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(12), cursor: z.string().nullish() }))
    .query(async ({ input }) => {
      // very simple heuristic: overall reactions/comments
      const items = await prisma.opinion.findMany({
        where: {},
        select: {
          id: true,
          kind: true,
          text: true,
          createdAt: true,
          assets: { select: { id: true, url: true, altText: true }, orderBy: { id: 'asc' as const } },
          _count: { select: { reactions: true, comments: true } },
        },
        orderBy: [
          { reactions: { _count: 'desc' } as any },
          { comments: { _count: 'desc' } as any },
          { createdAt: 'desc' as const },
        ],
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      })
      const hasMore = items.length > input.limit
      const slice = hasMore ? items.slice(0, input.limit) : items
      const clean = slice.map(({ _count, ...r }) => ({
        ...r,
        reactionCount: _count?.reactions ?? 0,
        commentCount: _count?.comments ?? 0,
      }))
      return { items: clean, nextCursor: hasMore ? slice[slice.length - 1]!.id : null }
    }),

  // ──────────────────────────
  // Comments
  // ──────────────────────────
  commentsList: publicProcedure
    .input(z.object({ id: z.string().min(1), limit: z.number().int().min(1).max(200).default(100) }))
    .query(async ({ input }) => {
      const items = await prisma.opinionComment.findMany({
        where: { opinionId: input.id },
        select: { id: true, text: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
        take: input.limit,
      })
      return { items }
    }),

  comment: protectedProcedure
    .input(z.object({ id: z.string().min(1), text: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const userId = (ctx as any).userId
      await prisma.opinionComment.create({
        data: { opinionId: input.id, text: input.text, userId }, // userId only for abuse control; keep UI anonymous
      })
      return { ok: true }
    }),

  // ──────────────────────────
  // Reactions (like once)
  // ──────────────────────────
  react: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const userId = (ctx as any).userId
      // ensure single like per user
      const exists = await prisma.opinionReaction.findFirst({ where: { opinionId: input.id, userId } })
      if (exists) return { ok: true }
      await prisma.opinionReaction.create({ data: { opinionId: input.id, userId } })
      return { ok: true }
    }),

  // ──────────────────────────
  // Votes (one per user)
  // ──────────────────────────
  vote: protectedProcedure
    .input(z.object({ id: z.string().min(1), optionId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const userId = (ctx as any).userId
      const opinion = await prisma.opinion.findUnique({ where: { id: input.id }, select: { kind: true } })
      if (!opinion || opinion.kind !== 'POLL') throw new Error('Not a poll')

      const existing = await prisma.opinionVote.findFirst({ where: { opinionId: input.id, userId } })
      if (existing) return { ok: true }

      await prisma.opinionVote.create({ data: { opinionId: input.id, optionId: input.optionId, userId } })
      return { ok: true }
    }),
})