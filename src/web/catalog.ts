export type ModelKind = 'checkpoint' | 'lora' | 'vae' | 'controlnet' | 'text_encoder'

export interface LocalModel {
  id: string
  name: string
  filename: string
  kind: ModelKind
  size: number
  family: string
  relativePath: string
  example?: boolean
  component?: string
  origin?: {provider:string; repo:string; path:string; revision:string; sha256?:string}
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let unit = 0
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024
    unit++
  }
  return `${Number(bytes.toFixed(unit >= 3 ? 2 : 1))} ${units[unit]}`
}

// Preserve hub metadata on rescan only for the same registered path and file size.
export function refreshedModel(m:LocalModel,old?:LocalModel){
  if(!old?.origin||old.id!==m.id||old.size!==m.size)return m
  return {...m,name:old.name,component:old.component,family:old.family,origin:old.origin}
}
