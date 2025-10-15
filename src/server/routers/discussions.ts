// src/server/routers/discussions.ts
import { router, publicProcedure, protectedProcedure } from '@/server/trpc'
import { prisma } from '@/server/utils/prisma'
import { z } from '@/lib/zod'

function toDate(s?: string | null) {
  if (!s) return undefined
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? undefined : d
}

const listInput = z.object({
  q: z.string().optional(),
  tags: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional(),
  user: z.string().optional(),
  communitySlug: z.string().optional(),
  sort: z.enum(['hot', 'top', 'new', 'commented', 'trending']).default('hot'),
  order: z.enum(['asc', 'desc']).default('desc'),
  cursor: z.string().optional(),
  limit: z.number().min(1).max(50).default(20),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
})

function calcHotScore(reactions: number, comments: number, createdAt: Date) {
  const hours = (Date.now() - createdAt.getTime()) / 36e5
  const freshness = Math.max(0.2, 1 / (1 + hours / 24))
  return reactions * 1.0 + comments * 0.6 + freshness
}
function calcTrendScore(reactions: number, comments: number) {
  return reactions * 0.7 + comments * 0.5
}

export const discussionsRouter = router({
  // ---------------- Communities ----------------

  createCommunity: protectedProcedure.input(
    z.object({
      name: z.string().min(3).max(60),
      slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(64),
      topic: z.string().optional(),
      tags: z.array(z.string()).max(10).optional(),
      avatarUrl: z.string().url().optional().nullable(),
      coverUrl: z.string().url().optional().nullable(),
      about: z.string().max(1000).optional().nullable(),
    })
  ).mutation(async ({ ctx, input }) => {
    const exists = await prisma.community.findUnique({ where: { slug: input.slug }, select: { id: true } })
    if (exists) throw new Error('This community URL is already taken')

    // NOTE: Your schema uses ownerUserId (not creatorUserId)
    const created = await prisma.community.create({
      data: {
        name: input.name,
        slug: input.slug,
        topic: input.topic ?? null,
        tags: input.tags ?? [],
        avatarUrl: input.avatarUrl ?? null,
        coverUrl: input.coverUrl ?? null,
        about: input.about ?? null,
        ownerUserId: ctx.userId!, // <— important fix
      }
    })

    // Add creator as first member (no counters — schema doesn’t have them)
    await prisma.communityMember.create({
      data: { communityId: created.id, userId: ctx.userId!, role: 'OWNER' }
    })

    return created
  }),

  updateCommunityMeta: protectedProcedure.input(
    z.object({
      slug: z.string(),
      patch: z.object({
        name: z.string().min(3).max(60).optional(),
        topic: z.string().optional().nullable(),
        tags: z.array(z.string()).max(10).optional(),
        avatarUrl: z.string().url().optional().nullable(),
        coverUrl: z.string().url().optional().nullable(),
        about: z.string().max(1000).optional().nullable(),
      })
    })
  ).mutation(async ({ ctx, input }) => {
    const community = await prisma.community.findUnique({
      where: { slug: input.slug },
      select: { id: true, members: { where: { userId: ctx.userId! }, select: { role: true } } }
    })
    if (!community) throw new Error('Community not found')
    const isOwner = community.members.some(m => m.role === 'OWNER')
    if (!isOwner) throw new Error('Only owners can update community settings')

    return prisma.community.update({
      where: { id: community.id },
      data: {
        name: input.patch.name ?? undefined,
        topic: input.patch.topic === undefined ? undefined : (input.patch.topic || null),
        tags: input.patch.tags ?? undefined,
        avatarUrl: input.patch.avatarUrl === undefined ? undefined : (input.patch.avatarUrl || null),
        coverUrl: input.patch.coverUrl === undefined ? undefined : (input.patch.coverUrl || null),
        about: input.patch.about === undefined ? undefined : (input.patch.about || null),
      }
    })
  }),

  getCommunityBySlug: publicProcedure.input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const c = await prisma.community.findUnique({
        where: { slug: input.slug },
        select: {
          id: true,
          name: true,
          slug: true,
          topic: true,
          tags: true,
          about: true,
          avatarUrl: true,
          coverUrl: true,
          createdAt: true,
          ownerUserId: true,
          _count: { select: { members: true, posts: true } },
        },
      })

      if (!c) return null

      // Load owner's public profile (for display in header)
      const ownerProfile = await prisma.profile.findUnique({
        where: { userId: c.ownerUserId },
        select: { userId: true, displayName: true, handle: true, avatarUrl: true },
      })

      const memberCount = c._count.members
      const postCount = c._count.posts
      const isOwner = !!ctx?.userId && ctx.userId === c.ownerUserId

      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        topic: c.topic,
        tags: c.tags,
        about: c.about,
        avatarUrl: c.avatarUrl,
        coverUrl: c.coverUrl,
        createdAt: c.createdAt,
        ownerUserId: c.ownerUserId,
        owner: ownerProfile || null,
        memberCount,
        postCount,
        isOwner,
      }
    }),

  listCommunities: publicProcedure.input(
    z.object({ q: z.string().optional(), cursor: z.string().optional(), limit: z.number().min(1).max(50).default(24) })
  ).query(async ({ input }) => {
    const rows = await prisma.community.findMany({
      where: input.q ? {
        OR: [
          { name: { contains: input.q, mode: 'insensitive' } },
          { topic: { contains: input.q, mode: 'insensitive' } },
          { tags: { hasSome: [input.q] } },
        ]
      } : undefined,
      orderBy: [{ createdAt: 'desc' }], // without columns to sort by popularity, fallback to createdAt
      take: input.limit + 1,
      cursor: input.cursor ? { id: input.cursor } : undefined,
      select: {
        id: true, name: true, slug: true, topic: true, tags: true,
        about: true, avatarUrl: true, coverUrl: true, createdAt: true,
        _count: { select: { members: true, posts: true } },
      }
    })
    const nextCursor = rows.length > input.limit ? rows.pop()!.id : undefined
    const items = rows.map(r => ({
      ...r,
      memberCount: r._count.members,
      postCount: r._count.posts,
    }))
    return { items, nextCursor }
  }),

  joinCommunity: protectedProcedure.input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.community.findUnique({ where: { slug: input.slug } })
      if (!c) throw new Error('Community not found')

      // Upsert-like logic without counters
      const existing = await prisma.communityMember.findUnique({
        where: { communityId_userId: { communityId: c.id, userId: ctx.userId! } }
      })
      if (existing) return { ok: true, joined: false }

      await prisma.communityMember.create({
        data: { communityId: c.id, userId: ctx.userId!, role: 'MEMBER' }
      })
      return { ok: true, joined: true }
    }),

  leaveCommunity: protectedProcedure.input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.community.findUnique({ where: { slug: input.slug } })
      if (!c) throw new Error('Community not found')
      const mem = await prisma.communityMember.findUnique({
        where: { communityId_userId: { communityId: c.id, userId: ctx.userId! } }
      })
      if (!mem) return { ok: true }
      await prisma.communityMember.delete({
        where: { communityId_userId: { communityId: c.id, userId: ctx.userId! } }
      })
      return { ok: true }
    }),

  // ---------------- Posts (discussions) ----------------

  createPost: protectedProcedure.input(
    z.object({
      communitySlug: z.string().optional(), // omitted => Universe (no community)
      title: z.string().min(1).max(160).optional(),
      text: z.string().max(10_000).optional(),
      link: z.string().url().optional(),
      code: z.string().max(10_000).optional(),
      tags: z.array(z.string()).max(10).optional(),
      kind: z.enum(['TEXT','PHOTO','POLL']).default('TEXT'),
      assets: z.array(z.object({ url: z.string().url(), altText: z.string().optional().nullable() })).optional(),
      pollOptions: z.array(z.string().min(1)).max(8).optional(),
      pollEndsAt: z.string().optional(),
    })
  ).mutation(async ({ ctx, input }) => {
    const community = input.communitySlug
      ? await prisma.community.findUnique({ where: { slug: input.communitySlug } })
      : null

    const created = await prisma.opinion.create({
      data: {
        authorUserId: ctx.userId!,
        communityId: community?.id ?? null, // Universe when null
        kind: input.kind as any,
        title: input.title ?? null,
        text: input.text ?? null,
        link: input.link ?? null,
        code: input.code ?? null,
        tags: input.tags ?? [],
        isDiscussion: true,
        pollEndsAt: input.pollEndsAt ? new Date(input.pollEndsAt) : null,
        assets: input.assets?.length
          ? { create: input.assets.map(a => ({ url: a.url, altText: a.altText ?? null })) }
          : undefined,
        pollOptions: input.pollOptions?.length
          ? { create: input.pollOptions.map(label => ({ label })) }
          : undefined,
      }
    })

    // NOTE: no postCount increment here (column not in schema)

    // initialize scores cheaply
    const hot = calcHotScore(0, 0, created.createdAt)
    const trend = calcTrendScore(0, 0)
    await prisma.opinion.update({
      where: { id: created.id },
      data: { scoreHot: hot, scoreTrend: trend }
    })

    return created
  }),

  listPosts: publicProcedure.input(listInput).query(async ({ input }) => {
const where: any = { removed: false, isDiscussion: true }
    if (input.communitySlug) {
      const c = await prisma.community.findUnique({ where: { slug: input.communitySlug }, select: { id: true } })
      if (!c) return { items: [], nextCursor: undefined }
      where.communityId = c.id
    } else {
      // Universe = posts that are NOT in any community
      where.communityId = null
    }

    if (input.q) {
      where.OR = [
        { title: { contains: input.q, mode: 'insensitive' } },
        { text:  { contains: input.q, mode: 'insensitive' } },
        { tags:  { hasSome: [input.q] } },
      ]
    }
    if (input.tags?.length) where.tags = { hasSome: input.tags }
    if (input.topics?.length) where.tags = { hasSome: input.topics }

    const df = toDate(input.dateFrom)
    const dt = toDate(input.dateTo)
    if (df || dt) where.createdAt = { ...(df ? { gte: df } : {}), ...(dt ? { lte: dt } : {}) }

    if (input.user) {
      const byHandle = await prisma.profile.findUnique({
        where: { handle: input.user },
        select: { userId: true }
      })
      const userId = byHandle?.userId ?? input.user
      where.authorUserId = userId
    }

    const orderBy =
      input.sort === 'new'       ? [{ createdAt: input.order }] :
      input.sort === 'top'       ? [{ reactionCount: 'desc' }] :
      input.sort === 'commented' ? [{ commentCount: 'desc' }] :
      input.sort === 'trending'  ? [{ scoreTrend: 'desc' }] :
                                  [{ scoreHot: 'desc' }]

    const items = await prisma.opinion.findMany({
      where,
      orderBy,
      take: input.limit + 1,
      cursor: input.cursor ? { id: input.cursor } : undefined,
      select: {
        id: true, title: true, text: true, link: true, code: true, tags: true, kind: true,
        createdAt: true, authorUserId: true, communityId: true,
        assets: { select: { id: true, url: true, altText: true } },
        commentCount: true, reactionCount: true, scoreHot: true, scoreTrend: true,
      }
    })
    const nextCursor = items.length > input.limit ? items.pop()!.id : undefined

    // Enrich with author profile (displayName, handle, avatarUrl) and community meta (name, slug)
    const authorIds = Array.from(new Set(items.map(i => i.authorUserId).filter(Boolean))) as string[]
    const communityIds = Array.from(new Set(items.map(i => i.communityId).filter(Boolean))) as string[]

    const [profiles, comms] = await Promise.all([
      authorIds.length
        ? prisma.profile.findMany({
            where: { userId: { in: authorIds } },
            select: { userId: true, displayName: true, handle: true, avatarUrl: true }
          })
        : Promise.resolve([] as any[]),
      communityIds.length
        ? prisma.community.findMany({
            where: { id: { in: communityIds } },
            select: { id: true, name: true, slug: true }
          })
        : Promise.resolve([] as any[]),
    ])

    const profMap = new Map(profiles.map(p => [p.userId, p]))
    const commMap = new Map(comms.map(c => [c.id, c]))

    const withMeta = items.map(it => ({
      ...it,
      author: profMap.has(it.authorUserId)
        ? {
            userId: it.authorUserId,
            displayName: profMap.get(it.authorUserId)!.displayName,
            handle: profMap.get(it.authorUserId)!.handle,
            avatarUrl: profMap.get(it.authorUserId)!.avatarUrl,
          }
        : null,
      community: it.communityId && commMap.has(it.communityId)
        ? {
            id: it.communityId,
            name: commMap.get(it.communityId)!.name,
            slug: commMap.get(it.communityId)!.slug,
          }
        : null,
    }))

    return { items: withMeta, nextCursor }
  }),

  // ---------------- Reactions / Likes ----------------

  toggleLike: protectedProcedure.input(z.object({ opinionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const res = await prisma.$transaction(async (tx) => {
        const existing = await tx.opinionReaction.findUnique({
          where: { opinionId_userId_kind: { opinionId: input.opinionId, userId: ctx.userId!, kind: 'like' } }
        })
        if (existing) {
          await tx.opinionReaction.delete({
            where: { opinionId_userId_kind: { opinionId: input.opinionId, userId: ctx.userId!, kind: 'like' } }
          })
          await tx.opinion.update({
            where: { id: input.opinionId },
            data: {
              reactionCount: { decrement: 1 },
              scoreHot: { set: 0 },
              scoreTrend: { set: 0 },
            }
          })
          return { liked: false }
        } else {
          await tx.opinionReaction.create({
            data: { opinionId: input.opinionId, userId: ctx.userId!, kind: 'like' }
          })
          await tx.opinion.update({
            where: { id: input.opinionId },
            data: {
              reactionCount: { increment: 1 },
              scoreHot: { set: 0 },
              scoreTrend: { set: 0 },
            }
          })
          return { liked: true }
        }
      })

      const op = await prisma.opinion.findUnique({
        where: { id: input.opinionId },
        select: { id: true, reactionCount: true, commentCount: true, createdAt: true }
      })
      if (op) {
        await prisma.opinion.update({
          where: { id: op.id },
          data: {
            scoreHot: calcHotScore(op.reactionCount, op.commentCount, op.createdAt),
            scoreTrend: calcTrendScore(op.reactionCount, op.commentCount),
          }
        })
      }

      return res
    }),

  // ---------------- Comments ----------------

  addComment: protectedProcedure.input(z.object({ opinionId: z.string(), text: z.string().min(1).max(1000) }))
    .mutation(async ({ ctx, input }) => {
      await prisma.$transaction(async (tx) => {
        await tx.opinionComment.create({
          data: {
            opinionId: input.opinionId,
            text: input.text,
            authorUserId: ctx.userId!,
          }
        })
        await tx.opinion.update({
          where: { id: input.opinionId },
          data: { commentCount: { increment: 1 } }
        })
      })
      const op = await prisma.opinion.findUnique({
        where: { id: input.opinionId },
        select: { id: true, reactionCount: true, commentCount: true, createdAt: true }
      })
      if (op) {
        await prisma.opinion.update({
          where: { id: op.id },
          data: {
            scoreHot: calcHotScore(op.reactionCount, op.commentCount, op.createdAt),
            scoreTrend: calcTrendScore(op.reactionCount, op.commentCount),
          }
        })
      }
      return { ok: true }
    }),

  listComments: publicProcedure.input(z.object({ opinionId: z.string(), cursor: z.string().optional(), limit: z.number().min(1).max(50).default(20) }))
    .query(async ({ input }) => {
      const items = await prisma.opinionComment.findMany({
        where: { opinionId: input.opinionId, removed: false },
        orderBy: { createdAt: 'asc' },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        select: {
          id: true, text: true, createdAt: true, authorUserId: true
        }
      })
      const nextCursor = items.length > input.limit ? items.pop()!.id : undefined
      return { items, nextCursor }
    }),

  deleteComment: protectedProcedure.input(z.object({ commentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.opinionComment.findUnique({ where: { id: input.commentId } })
      if (!c) throw new Error('Not found')
      if (c.authorUserId !== ctx.userId) throw new Error('Not allowed')
      await prisma.$transaction(async (tx) => {
        await tx.opinionComment.update({ where: { id: input.commentId }, data: { removed: true } })
        await tx.opinion.update({ where: { id: c.opinionId }, data: { commentCount: { decrement: 1 } } })
      })
      return { ok: true }
    }),

  // ---------------- Save / Unsave ----------------

  savePost: protectedProcedure.input(z.object({ opinionId: z.string(), listName: z.string().min(1).default('Saved discussions') }))
    .mutation(async ({ ctx, input }) => {
      const list = await prisma.savedList.upsert({
        where: { userId_name: { userId: ctx.userId!, name: input.listName } },
        create: { userId: ctx.userId!, name: input.listName, kind: 'DISCUSSIONS' as any },
        update: { kind: 'DISCUSSIONS' as any },
        select: { id: true }
      })
      await prisma.savedItem.upsert({
        where: { listId_opinionId: { listId: list.id, opinionId: input.opinionId } },
        create: { listId: list.id, opinionId: input.opinionId },
        update: {},
      })
      return { ok: true }
    }),

  unsavePost: protectedProcedure.input(z.object({ opinionId: z.string(), listName: z.string().min(1).default('Saved discussions') }))
    .mutation(async ({ ctx, input }) => {
      const list = await prisma.savedList.findUnique({
        where: { userId_name: { userId: ctx.userId!, name: input.listName } },
        select: { id: true }
      })
      if (!list) return { ok: true }
      await prisma.savedItem.deleteMany({
        where: { listId: list.id, opinionId: input.opinionId }
      })
      return { ok: true }
    }),
})

export type DiscussionsRouter = typeof discussionsRouter