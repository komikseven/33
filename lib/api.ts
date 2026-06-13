// ─────────────────────────────────────────────────────────────────────────────
// lib/api.ts — Semua fungsi fetch & tipe data untuk KOMIKU V3
// ─────────────────────────────────────────────────────────────────────────────

export const SITE_BASE = "https://komik7.my.id"
const API_BASE = `${SITE_BASE}/wp-json/wp/v2`

// ─── Manga type definitions ───────────────────────────────────────────────────

export const MANGA_TYPES = [
  { slug: "manga",   label: "Manga",   flag: "jp" },
  { slug: "manhwa",  label: "Manhwa",  flag: "kr" },
  { slug: "manhua",  label: "Manhua",  flag: "cn" },
] as const

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Genre {
  id: number
  name: string
  slug: string
  count?: number
}

export interface Series {
  id: number
  name: string
  slug: string
  thumbnail?: string
  description?: string
  count?: number
  score?: string | number
  status?: string
  mangaType?: string
  genres?: Genre[]
  author?: string
  artist?: string
}

export interface Chapter {
  id: number
  title: string
  seriesTitle?: string
  chapterNumber: string
  date: string
  categoryId: number
  seriesId?: number
  thumbnail?: string
  images: string[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Generic SWR fetcher
 */
export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Fetch error ${res.status}: ${url}`)
  return res.json() as Promise<T>
}

/**
 * Proxy gambar melalui /api/img untuk bypass hotlink protection
 */
export function proxyImage(src?: string | null): string {
  if (!src) return "/manga-placeholder.png"
  // Jangan proxy gambar lokal / placeholder
  if (src.startsWith("/") || src.startsWith("data:")) return src
  return `/api/img?url=${encodeURIComponent(src)}`
}

/**
 * Format tanggal ke string relatif (e.g. "2 hari lalu")
 */
export function timeAgo(dateStr?: string): string {
  if (!dateStr) return ""
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr

  const now = Date.now()
  const diff = now - date.getTime()
  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour
  const week = 7 * day
  const month = 30 * day

  if (diff < minute) return "Baru saja"
  if (diff < hour) return `${Math.floor(diff / minute)} menit lalu`
  if (diff < day) return `${Math.floor(diff / hour)} jam lalu`
  if (diff < week) return `${Math.floor(diff / day)} hari lalu`
  if (diff < month) return `${Math.floor(diff / week)} minggu lalu`
  return `${Math.floor(diff / month)} bulan lalu`
}

/**
 * Format tanggal ke string DD Mon YYYY
 */
export function formatDate(dateStr?: string): string {
  if (!dateStr) return ""
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

// ─── Series (manga list) ──────────────────────────────────────────────────────

/**
 * Ambil satu halaman series dari WP categories
 * Setiap category = satu judul manga di komik7
 */
export async function getSeriesPage(
  page = 1,
  perPage = 24,
): Promise<{ series: Series[]; totalPages: number }> {
  const res = await fetch(
    `${API_BASE}/categories?per_page=${perPage}&page=${page}&_fields=id,name,slug,description,count&hide_empty=true`,
    { next: { revalidate: 300 } },
  )
  if (!res.ok) throw new Error(`getSeriesPage error ${res.status}`)

  const totalPages = Number(res.headers.get("X-WP-TotalPages") ?? 1)
  const raw = await res.json() as Array<{
    id: number; name: string; slug: string; description?: string; count?: number
  }>

  const series: Series[] = raw
    .filter((c) => c.slug !== "uncategorized")
    .map((c) => ({
      id: c.id,
      name: decodeHtml(c.name),
      slug: c.slug,
      // thumbnail disisipkan dari description field (base64 atau URL)
      thumbnail: extractThumbnailFromDescription(c.description ?? ""),
      description: stripHtml(c.description ?? ""),
      count: c.count ?? 0,
    }))

  return { series, totalPages }
}

/**
 * Ambil detail series dari scrape-detail API (scrape HTML komik7)
 * Hasilnya diperkaya dengan thumbnail, mangaType, sinopsis, genres, dll
 */
export async function getSeries(categoryId: number): Promise<Series | null> {
  // 1. Ambil slug dari categoryId
  const slugRes = await fetch(`/api/category-slug?id=${categoryId}`)
  if (!slugRes.ok) return null
  const { slug } = await slugRes.json() as { slug?: string }
  if (!slug) return null

  return getSeriesBySlug(slug)
}

export async function getSeriesBySlug(slug: string): Promise<Series | null> {
  // 1. Data dasar dari WP categories
  const catRes = await fetch(
    `${API_BASE}/categories?slug=${encodeURIComponent(slug)}&_fields=id,name,slug,description,count`,
    { next: { revalidate: 3600 } },
  )
  if (!catRes.ok) return null
  const cats = await catRes.json() as Array<{
    id: number; name: string; slug: string; description?: string; count?: number
  }>
  if (!cats.length) return null
  const cat = cats[0]

  // 2. Detail dari scraper (thumbnail, mangaType, sinopsis, genres, score, status)
  let detail: Partial<{
    thumbnail: string
    mangaType: string
    sinopsis: string
    score: string
    status: string
    author: string
    artist: string
    genres: Array<{ name: string; slug: string }>
  }> = {}
  try {
    const detailRes = await fetch(`/api/scrape-detail?slug=${encodeURIComponent(slug)}`, {
      next: { revalidate: 3600 },
    })
    if (detailRes.ok) detail = await detailRes.json()
  } catch { /* pakai data WP saja */ }

  const genres: Genre[] = (detail.genres ?? []).map((g, i) => ({
    id: i + 1,
    name: g.name,
    slug: g.slug,
  }))

  return {
    id: cat.id,
    name: decodeHtml(cat.name),
    slug: cat.slug,
    thumbnail: detail.thumbnail || extractThumbnailFromDescription(cat.description ?? ""),
    description: detail.sinopsis || stripHtml(cat.description ?? ""),
    count: cat.count ?? 0,
    score: detail.score,
    status: detail.status,
    mangaType: detail.mangaType,
    genres,
    author: detail.author,
    artist: detail.artist,
  }
}

/**
 * Ambil thumbnail untuk series card via scrape-detail
 * (dipanggil lazy dari SeriesCard jika thumbnail belum ada)
 */
export async function getSeriesThumbnail(categoryId: number): Promise<string | undefined> {
  try {
    const slugRes = await fetch(`/api/category-slug?id=${categoryId}`)
    if (!slugRes.ok) return undefined
    const { slug } = await slugRes.json() as { slug?: string }
    if (!slug) return undefined

    const detailRes = await fetch(`/api/scrape-detail?slug=${encodeURIComponent(slug)}`)
    if (!detailRes.ok) return undefined
    const detail = await detailRes.json() as { thumbnail?: string }
    return detail.thumbnail
  } catch {
    return undefined
  }
}

// ─── Chapters ─────────────────────────────────────────────────────────────────

/**
 * Ambil satu chapter (post) berdasarkan ID
 */
export async function getChapter(postId: number): Promise<Chapter | null> {
  const res = await fetch(
    `${API_BASE}/posts/${postId}?_fields=id,title,date,categories,meta`,
    { next: { revalidate: 3600 } },
  )
  if (!res.ok) return null
  const post = await res.json() as {
    id: number
    title: { rendered: string }
    date: string
    categories?: number[]
    meta?: Record<string, unknown>
  }

  const categoryId = post.categories?.[0] ?? 0
  const { seriesTitle, chapterNumber } = parseChapterTitle(decodeHtml(post.title.rendered))

  // Ambil gambar dari meta (MangaStream menyimpan images di post meta)
  const images = extractImagesFromMeta(post.meta ?? {})

  return {
    id: post.id,
    title: decodeHtml(post.title.rendered),
    seriesTitle,
    chapterNumber,
    date: post.date,
    categoryId,
    images,
  }
}

/**
 * Ambil semua chapter dalam satu series (category)
 */
export async function getChaptersByCategory(
  categoryId: number,
  perPage = 100,
): Promise<Chapter[]> {
  const res = await fetch(
    `${API_BASE}/posts?categories=${categoryId}&per_page=${perPage}&orderby=date&order=desc&_fields=id,title,date,categories`,
    { next: { revalidate: 300 } },
  )
  if (!res.ok) return []
  const posts = await res.json() as Array<{
    id: number; title: { rendered: string }; date: string; categories?: number[]
  }>

  return posts.map((p) => {
    const { seriesTitle, chapterNumber } = parseChapterTitle(decodeHtml(p.title.rendered))
    return {
      id: p.id,
      title: decodeHtml(p.title.rendered),
      seriesTitle,
      chapterNumber,
      date: p.date,
      categoryId: p.categories?.[0] ?? categoryId,
      images: [],
    }
  })
}

/**
 * Ambil chapter terbaru (semua kategori, diurutkan berdasarkan tanggal)
 */
export async function getLatestChapters(
  page = 1,
  perPage = 24,
): Promise<{ chapters: Chapter[]; totalPages: number }> {
  const res = await fetch(
    `${API_BASE}/posts?per_page=${perPage}&page=${page}&orderby=date&order=desc&_fields=id,title,date,categories`,
    { next: { revalidate: 60 } },
  )
  if (!res.ok) throw new Error(`getLatestChapters error ${res.status}`)

  const totalPages = Number(res.headers.get("X-WP-TotalPages") ?? 1)
  const posts = await res.json() as Array<{
    id: number; title: { rendered: string }; date: string; categories?: number[]
  }>

  const chapters: Chapter[] = posts.map((p) => {
    const { seriesTitle, chapterNumber } = parseChapterTitle(decodeHtml(p.title.rendered))
    return {
      id: p.id,
      title: decodeHtml(p.title.rendered),
      seriesTitle,
      chapterNumber,
      date: p.date,
      categoryId: p.categories?.[0] ?? 0,
      images: [],
    }
  })

  return { chapters, totalPages }
}

// ─── Search ───────────────────────────────────────────────────────────────────

export async function searchSeries(query: string): Promise<Series[]> {
  if (!query.trim()) return []
  const res = await fetch(
    `${API_BASE}/categories?search=${encodeURIComponent(query)}&per_page=20&_fields=id,name,slug,description,count`,
    { next: { revalidate: 60 } },
  )
  if (!res.ok) return []
  const raw = await res.json() as Array<{
    id: number; name: string; slug: string; description?: string; count?: number
  }>
  return raw
    .filter((c) => c.slug !== "uncategorized")
    .map((c) => ({
      id: c.id,
      name: decodeHtml(c.name),
      slug: c.slug,
      thumbnail: extractThumbnailFromDescription(c.description ?? ""),
      description: stripHtml(c.description ?? ""),
      count: c.count ?? 0,
    }))
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function decodeHtml(text: string): string {
  return (text || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;/g, "-")
    .replace(/&nbsp;/g, " ")
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Thumbnail kadang disimpan sebagai URL di field description WP category
 * (konvensi komik7: baris pertama description berisi URL gambar)
 */
function extractThumbnailFromDescription(description: string): string | undefined {
  if (!description) return undefined
  // Cek apakah description dimulai dengan URL gambar
  const urlMatch = description.match(/^(https?:\/\/[^\s<"]+\.(?:jpg|jpeg|png|webp|gif))/i)
  return urlMatch?.[1]
}

/**
 * Parse judul chapter seperti "Komik XYZ Chapter 12" → { seriesTitle, chapterNumber }
 */
function parseChapterTitle(title: string): { seriesTitle?: string; chapterNumber: string } {
  // Pola: "Judul Komik Chapter 12.5" atau "Judul Komik Ch. 12"
  const match = title.match(/^(.+?)\s+(?:Chapter|Ch\.?)\s*([\d.]+)/i)
  if (match) {
    return {
      seriesTitle: match[1].trim(),
      chapterNumber: match[2],
    }
  }
  // Fallback: angka di akhir judul
  const numMatch = title.match(/(\d+(?:\.\d+)?)$/)
  return {
    seriesTitle: title,
    chapterNumber: numMatch?.[1] ?? "?",
  }
}

/**
 * Ekstrak URL gambar dari post meta MangaStream
 * MangaStream menyimpan images di meta key "manga_chapter_image_ids" atau sejenisnya
 */
function extractImagesFromMeta(meta: Record<string, unknown>): string[] {
  // Coba berbagai key yang digunakan plugin MangaStream/Madara
  const possibleKeys = [
    "_wp_manga_chapter_image_ids",
    "manga_chapter_image_ids",
    "wp_manga_chapter_image_ids",
    "_wp_manga_source",
  ]

  for (const key of possibleKeys) {
    const val = meta[key]
    if (!val) continue

    if (Array.isArray(val)) {
      const urls = val.filter((v) => typeof v === "string" && v.startsWith("http"))
      if (urls.length) return urls as string[]
    }

    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val)
        if (Array.isArray(parsed)) {
          const urls = parsed
            .map((item: unknown) =>
              typeof item === "string" ? item : (item as { url?: string })?.url ?? "",
            )
            .filter((u) => u.startsWith("http"))
          if (urls.length) return urls
        }
      } catch { /* bukan JSON */ }
    }
  }

  return []
}
