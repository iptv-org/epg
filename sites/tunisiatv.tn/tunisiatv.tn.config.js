const axios = require('axios')
const cheerio = require('cheerio')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')

dayjs.extend(utc)
dayjs.extend(timezone)

const origin = 'https://www.tunisiatv.tn'
const headers = {
  'Accept-Language': 'ar',
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
}

module.exports = {
  site: 'tunisiatv.tn',
  // The server returns today's schedule even for other weekdays.
  days: 1,
  request: { headers },
  url({ channel, date }) {
    return encodeURI(`${origin}/ar/programme/${date.day()}/${channel.site_id}`)
  },
  parser({ content, date }) {
    const $ = cheerio.load(content)
    const selected = $('.schedule a.channel.selected').attr('href')
    if (selected && selected.split('/')[3] !== String(date.day())) return []

    const programs = []
    let midnight = dayjs.tz(date.format('YYYY-MM-DD'), 'Africa/Tunis')
    let previous
    $('.schedule .card-md-list').each((_, card) => {
      const $card = $(card)
      const title = $card.find('h3').text().trim()
      const times = $card
        .find('time')
        .text()
        .trim()
        .split(/\s*-\s*/)
      if (!title || times.length !== 2 || !times.every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) {
        return
      }

      const [from, to] = times.map(time => {
        const [hour, minute] = time.split(':').map(Number)
        return hour * 60 + minute
      })
      // A broadcast day continues past midnight. Simultaneous regional feeds share a start.
      if (from < previous) midnight = midnight.add(1, 'day')
      previous = from
      const start = midnight.add(from, 'minute')
      // The last minute shown on the card is included in the broadcast.
      const stop = midnight.add(to + 1, 'minute').add(to < from ? 1 : 0, 'day')
      programs.push({
        title,
        description: $card.find('p').text().trim() || undefined,
        category: title.match(/^(كرة القدم|كرة السلة|مسلسل|شريط وثائقي|وثائقي)(?=[:\s])/)?.[1],
        icon: $card.find('figure img').attr('src'),
        start,
        stop
      })
    })

    return programs
  },
  async channels() {
    const { data } = await axios.get(`${origin}/ar/programme`, {
      headers,
      validateStatus: status => status === 200 || status === 307
    })
    // Next.js may send a redirect in the streamed HTML without a Location header.
    const path = data.match(/NEXT_REDIRECT;replace;(\/ar\/programme\/[^;]+);/)?.[1]
    const html = path ? (await axios.get(origin + path, { headers })).data : data
    const $ = cheerio.load(html)
    const channels = []
    $('.schedule a.channel').each((_, link) => {
      const href = $(link).attr('href') || ''
      const match = decodeURI(href).match(/^\/ar\/programme\/\d+\/([a-f0-9]{24}\/الوطنية ([12]))$/)
      if (match) {
        channels.push({
          site_id: match[1],
          xmltv_id: `ElWatania${match[2]}.tn@SD`,
          name: $(link).find('img').attr('alt'),
          lang: 'ar'
        })
      }
    })

    return channels
  }
}
