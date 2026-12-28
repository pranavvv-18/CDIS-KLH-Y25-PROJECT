import { useEffect } from 'react'
import { PRODUCT } from '@/config/organisation'

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return
    document.title = `${title} · ${PRODUCT.name}`
  }, [title])
}
