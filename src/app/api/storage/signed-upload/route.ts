import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { nanoid } from 'nanoid'

// Server-only: never expose SERVICE ROLE to the client
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY!
const DEFAULT_BUCKET = process.env.SUPABASE_BUCKET_PUBLIC || 'public'

// Allowed image mime types (for avatars/covers, etc.)
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
])

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, {
  auth: { persistSession: false },
})

export const runtime = 'nodejs'

function sanitizeFileName(name: string) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_')
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({} as any))

    const filename: string | undefined = body.filename
    const contentType: string | undefined = body.contentType
    // folder example: "opinions", "communities/avatars", "communities/covers"
    const folder: string = body.folder || 'opinions'
    const bucket: string = body.bucket || DEFAULT_BUCKET
    // If you want to enforce image types for certain folders, let the client pass expect:"image"
    const expect: 'image' | undefined = body.expect

    if (!filename || !contentType) {
      return NextResponse.json(
        { error: 'filename and contentType required' },
        { status: 400 }
      )
    }

    // Validate image-only uploads when expected (e.g., avatars/covers)
    if (expect === 'image' || /community|avatar|cover/i.test(folder)) {
      if (!ALLOWED_IMAGE_MIMES.has(contentType)) {
        return NextResponse.json(
          { error: `Unsupported image type. Allowed: ${Array.from(ALLOWED_IMAGE_MIMES).join(', ')}` },
          { status: 415 }
        )
      }
    }

    // Ensure the bucket exists (create if missing)
    const { data: buckets, error: listErr } = await supabaseAdmin.storage.listBuckets()
    if (listErr) {
      return NextResponse.json({ error: listErr.message }, { status: 400 })
    }
    const exists = buckets?.some((b) => b.name === bucket)
    if (!exists) {
      const { error: createErr } = await supabaseAdmin.storage.createBucket(bucket, {
        public: true, // public so we can compute publicUrl
        fileSizeLimit: 20 * 1024 * 1024, // 20MB
      })
      if (createErr) {
        return NextResponse.json({ error: createErr.message }, { status: 400 })
      }
    }

    // Build a safe, time-bucketed path
    const now = new Date()
    const y = now.getUTCFullYear()
    const m = String(now.getUTCMonth() + 1).padStart(2, '0')
    const safeName = `${nanoid()}-${sanitizeFileName(filename)}`
    const path = `${folder}/${y}/${m}/${safeName}`

    // Create a short-lived signed upload token for this path
    // Client must call: uploadToSignedUrl(path, token, file, { contentType, cacheControl: '31536000', upsert: true })
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUploadUrl(path)
    if (error || !data?.token) {
      return NextResponse.json(
        { error: error?.message || 'Failed to create signed upload URL' },
        { status: 400 }
      )
    }

    // Pre-compute the final public URL (works after upload completes)
    const { data: pub } = supabaseAdmin.storage.from(bucket).getPublicUrl(path)
    const publicUrl = pub.publicUrl

    // Recommend strong immutable cache for static assets (1 year)
    const cacheControlSeconds = '31536000'

    return NextResponse.json({
      bucket,
      path,
      token: data.token,
      publicUrl,
      // Hints for the client on how to use uploadToSignedUrl correctly
      upload: {
        contentType,
        upsert: true,
        cacheControl: cacheControlSeconds,
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Unknown error' }, { status: 500 })
  }
}
