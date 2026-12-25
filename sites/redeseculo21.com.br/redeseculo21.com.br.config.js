const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)

const API = 'https://os.asj.org.br/api/public/programs/schedule'
const TZ = 'America/Sao_Paulo'

module.exports = {
  site: 'redeseculo21.com.br',
  days: 2,
  url({ date }) {
    return `${API}/${date.format('YYYY-MM-DD')}`
  },
  async parser({ content, date }) {
    let items = parseItems(content)
    if (!date) return items.map(toProgram)

    // The API answers one Brazilian day (00:00 to 24:00, UTC-3). The first three hours of the
    // requested UTC day belong to the previous Brazilian day, so that day is loaded as well and
    // only what starts inside the requested UTC day is kept.
    const from = dayjs.utc(date.valueOf()).startOf('d')
    const to = from.add(1, 'd')
    const previous = await axios
      .get(`${API}/${from.subtract(1, 'd').format('YYYY-MM-DD')}`)
      .then(r => parseItems(r.data))
      .catch(() => [])

    return previous
      .concat(items)
      .map(toProgram)
      .filter(program => !program.start.isBefore(from) && program.start.isBefore(to))
  },
  channels() {
    return [{ site_id: 'redeseculo21', name: 'Rede Século 21', lang: 'pt' }]
  }
}

function toProgram(item) {
  const info = item.program || {}
  const start = parseTime(item.date, item.start)
  let stop = parseTime(item.date, item.end)
  if (!stop.isAfter(start)) stop = stop.add(1, 'd')

  return {
    title: info.title,
    description: info.description || null,
    category: info.category || null,
    image: info.imageUrl || null,
    presenter: Array.isArray(info.presenters) ? info.presenters : [],
    start,
    stop
  }
}

function parseTime(date, time) {
  // the last programme of a day ends at "24:00"
  const [hours, minutes] = String(time).split(':').map(Number)

  return dayjs.tz(date, 'YYYY-MM-DD', TZ).add(hours, 'h').add(minutes, 'm')
}

function parseItems(content) {
  try {
    const data =
      typeof content === 'string' || Buffer.isBuffer(content) ? JSON.parse(content) : content
    if (!data || !data.data || !Array.isArray(data.data.programs)) return []

    return data.data.programs.filter(item => item && item.date && item.start && item.end)
  } catch {
    return []
  }
}
