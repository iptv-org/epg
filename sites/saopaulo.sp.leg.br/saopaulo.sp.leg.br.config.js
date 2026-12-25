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
  site: 'saopaulo.sp.leg.br',
  days: 2,
  url: 'https://www.saopaulo.sp.leg.br/redecamara/programas/',
  request: {
    // the site answers 403 to any User-Agent containing "EPGGrabber" (robots.txt allows the page)
    headers: { 'User-Agent': 'iptv-org-epg (+https://github.com/iptv-org/epg)' }
  },
  parser({ content, date }) {
    const day = dayjs.tz(date.format('YYYY-MM-DD'), 'YYYY-MM-DD', TZ)
    // the page publishes one grid per day of the week: panel 1 is Monday, panel 7 is Sunday
    const rows = parseRows(content, date.day() || 7)
    const programs = rows.map(row => ({
      title: row.title,
      start: toTime(day, row.time),
      stop: null
    }))

    programs.forEach((program, i) => {
      program.stop = programs[i + 1] ? programs[i + 1].start : day.add(1, 'd')
    })

    return programs
  },
  channels() {
    return [{ site_id: 'tvcamara', name: 'TV Câmara São Paulo', lang: 'pt' }]
  }
}

function toTime(day, time) {
  const [hours, minutes] = time.split(':').map(Number)

  return day.add(hours, 'h').add(minutes, 'm')
}

function parseRows(content, weekday) {
  if (!content) return []
  const $ = cheerio.load(content)

  return $(`.tvc-painel[id$="-painel-${weekday}"] .tvc-programa`)
    .toArray()
    .map(el => ({
      time: $(el).find('.tvc-hora').text().trim(),
      title: $(el).find('.tvc-titulo').text().trim()
    }))
    .filter(row => /^\d{1,2}:\d{2}$/.test(row.time) && row.title)
}
