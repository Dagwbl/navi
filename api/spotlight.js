const source = 'https://fd.api.iris.microsoft.com/v4/api/selection?placement=88000820&bcnt=4&fmt=json&locale=en-CA&country=CA'

export async function GET() {
  try {
    const response = await fetch(source, { signal: AbortSignal.timeout(4000) })
    if (!response.ok) throw new Error('Spotlight unavailable')
    const { batchrsp } = await response.json()
    const photos = []
    for (const entry of batchrsp.items) {
      try {
        const { ad } = JSON.parse(entry.item)
        const url = new URL(ad.landscapeImage.asset)
        if (url.origin !== 'https://res.public.onecdn.static.microsoft' ||
            !url.pathname.startsWith('/creativeservice/') || url.username || url.password) continue
        const title = ad.iconHoverText.split(/\r?\n/)[0].trim()
        if (!title || typeof ad.copyright !== 'string' || !ad.copyright) continue
        photos.push({ src: url.href, title, credit: ad.copyright })
      } catch { /* Ignore incomplete entries. */ }
    }
    if (photos.length) return Response.json(photos, {
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400' },
    })
  } catch { /* Static photo references are also available in the client. */ }
  return Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } })
}
