const axios = require('axios')
const dayjs = require('dayjs')

const BASE_URL = 'https://epg-cdn.production-public.tubi.io/content/epg/programming'
const DEVICE_ID = '99248ddb-9858-40a1-b44d-b581574451b8'
const resolutions = ['h264_1080p', 'h265_1080p']

module.exports = {
  site: 'tubitv.com',
  days: 1,
  request: {
    cache: {
      ttl: 60 * 60 * 1000
    }
  },
  url({ channel }) {
    return getProgrammingUrl([channel.site_id])
  },
  parser({ content, date }) {
    let data
    try {
      data = JSON.parse(content)
    } catch {
      return []
    }
    const items = Array.isArray(data.rows) ? data.rows : []
    const programs = items.flatMap(channel => channel.programs || [])
    const startOfDay = date.startOf('d')
    const endOfDay = startOfDay.add(1, 'd')

    return programs
      .filter(item => {
        const start = dayjs(item.start_time)
        const stop = dayjs(item.end_time)
        return start.isBefore(endOfDay) && stop.isAfter(startOfDay)
      })
      .map(item => ({
        title: item.title,
        sub_title: item.episode_title || null,
        description: item.description || null,
        image: item.images?.landscape?.[0] || item.images?.thumbnail?.[0] || null,
        season: item.season_number,
        episode: item.episode_number,
        date: item.year ? String(item.year) : null,
        rating: parseRating(item.ratings),
        start: dayjs(item.start_time),
        stop: dayjs(item.end_time)
      }))
  },
  async channels() {
    const html = await axios.get('https://tubitv.com/live').then(response => response.data)
    const ids = [...html.matchAll(/"contents":(\[[^\]]+\])/g)]
      .flatMap(match => JSON.parse(match[1]))
      .filter(value => /^\d+$/.test(value))
    const uniqueIds = [...new Set(ids)]
    const rows = []

    for (let index = 0; index < uniqueIds.length; index += 25) {
      const data = await axios
        .get(getProgrammingUrl(uniqueIds.slice(index, index + 25)))
        .then(response => response.data)
      if (Array.isArray(data.rows)) rows.push(...data.rows)
    }

    return rows.map(item => ({
      lang: 'en',
      name: item.title,
      site_id: String(item.content_id),
      logo: item.images?.thumbnail?.[0] || item.images?.poster?.[0] || null
    }))
  }
}

function getProgrammingUrl(ids) {
  const params = new URLSearchParams({
    platform: 'web',
    device_id: DEVICE_ID,
    lookahead: '1',
    content_id: ids.join(',')
  })
  for (const resolution of resolutions) params.append('limit_resolutions[]', resolution)

  return `${BASE_URL}?${params}`
}

function parseRating(ratings) {
  const rating = Array.isArray(ratings) ? ratings[0] : null
  return rating
    ? {
        system: rating.system,
        value: rating.value || rating.code
      }
    : null
}
