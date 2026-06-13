"use client"

// ─────────────────────────────────────────────────────────────────────────────
// lib/storage.ts — localStorage hooks untuk Favorit & Riwayat Baca
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react"

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FavoriteItem {
  id: number
  name: string
  slug: string
  thumbnail?: string
  count?: number
  addedAt: number // timestamp
}

export interface HistoryItem {
  chapterId: number
  chapterNumber?: string
  seriesTitle: string
  seriesId: number
  thumbnail?: string
  readAt: number // timestamp
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FAVORITES_KEY = "komiku:favorites"
const HISTORY_KEY = "komiku:history"
const HISTORY_LIMIT = 50

// ─── Local storage helpers ────────────────────────────────────────────────────

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* quota exceeded or SSR */ }
}

// ─── useFavorites ─────────────────────────────────────────────────────────────

export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [ready, setReady] = useState(false)

  // Hydrate dari localStorage setelah mount (SSR-safe)
  useEffect(() => {
    setFavorites(readStorage<FavoriteItem[]>(FAVORITES_KEY, []))
    setReady(true)
  }, [])

  const isFavorite = useCallback(
    (id: number) => favorites.some((f) => f.id === id),
    [favorites],
  )

  const toggleFavorite = useCallback(
    (item: Omit<FavoriteItem, "addedAt">) => {
      setFavorites((prev) => {
        const exists = prev.some((f) => f.id === item.id)
        const next = exists
          ? prev.filter((f) => f.id !== item.id)
          : [{ ...item, addedAt: Date.now() }, ...prev]
        writeStorage(FAVORITES_KEY, next)
        return next
      })
    },
    [],
  )

  const removeFavorite = useCallback((id: number) => {
    setFavorites((prev) => {
      const next = prev.filter((f) => f.id !== id)
      writeStorage(FAVORITES_KEY, next)
      return next
    })
  }, [])

  const clearFavorites = useCallback(() => {
    setFavorites([])
    writeStorage(FAVORITES_KEY, [])
  }, [])

  return { favorites, isFavorite, toggleFavorite, removeFavorite, clearFavorites, ready }
}

// ─── useHistory ───────────────────────────────────────────────────────────────

export function useHistory() {
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setHistory(readStorage<HistoryItem[]>(HISTORY_KEY, []))
    setReady(true)
  }, [])

  const removeHistory = useCallback((chapterId: number) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.chapterId !== chapterId)
      writeStorage(HISTORY_KEY, next)
      return next
    })
  }, [])

  const clearHistory = useCallback(() => {
    setHistory([])
    writeStorage(HISTORY_KEY, [])
  }, [])

  return { history, removeHistory, clearHistory, ready }
}

// ─── saveHistory (non-hook, dipanggil dari Reader) ────────────────────────────

export function saveHistory(item: Omit<HistoryItem, "readAt">): void {
  try {
    const prev = readStorage<HistoryItem[]>(HISTORY_KEY, [])
    // Hapus entry lama untuk chapter yang sama (kalau re-read)
    const filtered = prev.filter((h) => h.chapterId !== item.chapterId)
    // Tambah di depan, batasi panjang
    const next = [{ ...item, readAt: Date.now() }, ...filtered].slice(0, HISTORY_LIMIT)
    writeStorage(HISTORY_KEY, next)
  } catch { /* SSR / private browsing */ }
}
