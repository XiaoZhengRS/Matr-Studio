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
