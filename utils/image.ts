// Reduz a foto no navegador antes de enviar (máx. 720 px, WEBP/JPEG) para ficar leve e rápida.
export async function fileToDataUrl(file: File, maxSize = 720): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  for (const quality of [0.82, 0.7, 0.55]) {
    let out = canvas.toDataURL('image/webp', quality)
    if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', quality)
    if (out.length <= 400_000) return out
  }
  throw new Error('Imagem muito grande. Tente uma foto menor.')
}
