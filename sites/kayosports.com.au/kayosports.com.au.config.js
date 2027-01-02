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

      const poster = imageUrl(entry.Image)
      const backdrop = imageUrl(entry.BackgroundImage)
      const images = []

      if (backdrop || poster) program.icon = backdrop || poster

      if (poster) {
        images.push({ type: 'poster', orient: 'P', value: poster })
      }

      if (backdrop) {
        images.push({ type: 'backdrop', orient: 'L', value: backdrop })
      }
      
      if (images.length) program.images = images

      const tmsId = clean(entry.AdditionalMetadata?.tmsId)
      if (/^(EP|SH|MV|SP)\d{12}$/.test(tmsId)) {
        program.episodeNum = {
          system: 'dd_progid',
          value: tmsId.replace(/(\d{4})$/, '.$1')
        }
      }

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
        site_id: tile.AssetId,
        logo: imageUrl(tile.LogoImage)
      }))
  }
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function imageUrl(image, quality = 100, width = 0, height = 0) {
  if (!image?.Id || !image.ImageMimeType) return null

  return `https://image.discovery.indazn.com/jp/v3/linear-channel/none/${image.Id}/contain/center/center/none/${quality}/${width}/${height}/${image.ImageMimeType}/image?brand=kayo`
}
