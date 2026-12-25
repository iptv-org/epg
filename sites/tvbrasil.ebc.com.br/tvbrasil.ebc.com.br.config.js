const cheerio = require('cheerio')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)

const TZ = 'America/Sao_Paulo'

module.exports = {
  site: 'tvbrasil.ebc.com.br',
  days: 2,
  url({ date, channel }) {
    return `https://tvbrasil.ebc.com.br/programacao/${date.format('YYYYMMDD')}/${channel.site_id}`
  },
  parser({ content, date }) {
    const programs = []
    const rows = parseRows(content)
    let day = dayjs.tz(date.format('YYYY-MM-DD'), 'YYYY-MM-DD', TZ)
    let previous = null

    rows.forEach(row => {
      let start = toTime(day, row.time)
      // the list is one broadcast day: a time going backwards means it passed midnight
      if (previous && start.isBefore(previous)) {
        day = day.add(1, 'd')
        start = toTime(day, row.time)
      }
      previous = start

      // every row ends the programme before it; a row without a title is a gap in the schedule
      const last = programs[programs.length - 1]
      if (last && !last.stop) last.stop = start
      if (!row.title) return

      programs.push({
        title: row.title,
        rating: row.rating,
        url: row.url,
        start,
        stop: null
      })
    })

    const last = programs[programs.length - 1]
    if (last && !last.stop) last.stop = last.start.add(30, 'm')

    return programs
  },
  channels() {
    return [{ site_id: '2', name: 'TV Brasil', lang: 'pt' }]
  }
}

function toTime(day, time) {
  const [hours, minutes] = time.split(':').map(Number)

  return day.add(hours, 'h').add(minutes, 'm')
}

function parseRows(content) {
  if (!content) return []
  const $ = cheerio.load(content)

  return $('.horario')
    .toArray()
    .map(el => {
      const time = $(el).text().trim()
      const $name = $(el).nextAll('.nomeprograma').first()
      const $link = $name.find('a').first()
      const href = $link.attr('href')
      const age = $name.find('img.ebc-classind-inline-badge').attr('alt')

      return {
        time,
        title: ($link.text() || $name.text()).trim(),
        url: href ? new URL(href, 'https://tvbrasil.ebc.com.br').href : null,
        rating: age ? { system: 'ClassInd', value: age.trim() } : null
      }
    })
    .filter(row => /^\d{1,2}:\d{2}$/.test(row.time))
}
