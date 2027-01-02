const endpoint = 'https://rail-router.discovery.indazn.com/jp/v11/Rail?platform=web&id=Livetvschedule&country=au&brand=kayo&languageCode=en'

module.exports = {
  site: 'kayosports.com.au',
  request: {
    cache: { interpretHeader: false }
  },
  url() {
    return endpoint
  },
  parser({ content, channel }) {
    let data
    try {
      data = JSON.parse(content)
    } catch {
      return []
    }

    if (!Array.isArray(data?.Tiles) || !channel?.site_id) return []

    const schedule = data.Tiles.find(
      tile => tile?.AssetId === channel.site_id
    )?.LinearSchedule

    if (!schedule) return []

    const entries = [
      schedule.Now,
      schedule.Next,
      ...(Array.isArray(schedule.Later) ? schedule.Later : [])
    ]
    const programs = new Map()

    for (const entry of entries) {
      if (!entry) continue

      const episodeTitle = clean(entry.EpisodeTitle)
      const title = clean(entry.Title) || episodeTitle
      const start = Date.parse(entry.Start)
      const stop = Date.parse(entry.End)

      if (!title || !Number.isFinite(start) || !Number.isFinite(stop) || stop <= start) continue

      const program = {
        title,
        start: new Date(start).toISOString(),
        stop: new Date(stop).toISOString()
      }

      if (episodeTitle && episodeTitle !== title) program.subTitle = episodeTitle
      const description = clean(entry.Description)
      if (description) program.description = description

      const categories = new Set([
        ...(Array.isArray(entry.Genre) ? entry.Genre.map(genre => clean(genre?.name)) : []),
        clean(entry.ProgramType),
        entry.IsLive === true ? 'Live' : ''
      ].filter(Boolean))

      if (categories.size) program.categories = [...categories]

      const rating = clean(entry.TvRating)
      if (rating && rating !== 'NC') program.rating = { value: rating }

      const key = `${start}:${stop}`
      if (!programs.has(key)) programs.set(key, program)
    }

    return [...programs.values()].sort((a, b) => a.start.localeCompare(b.start))
  },

  async channels() {
    const response = await fetch(endpoint)
    if (!response.ok) throw new Error(`Kayo schedule HTTP ${response.status}`)
    
    const data = await response.json()
    if (!Array.isArray(data?.Tiles)) throw new Error('Kayo response has no Tiles array')
    
    return data.Tiles
      .filter(tile => tile?.AssetId && tile?.Title && tile?.LinearSchedule)
      .map(tile => ({
        lang: 'en',
        name: clean(tile.Title),
        site_id: tile.AssetId
      }))
  }
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}
