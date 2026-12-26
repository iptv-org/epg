const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)

module.exports = {
  site: 'i24news.tv',
  days: 2,
  url: function ({ channel }) {
    return `https://api.i24news.tv/v2/${channel.site_id}/schedules`
  },
  parser: function ({ content, date }) {
    let programs = []
    const items = parseItems(content, date)
    items.forEach(item => {
      if (!item.show) return
      const start = parseStart(item, date)
      let stop = parseStop(item, date)
      if (start && stop && stop.isBefore(start)) {
        stop = parseStop(item, date.add(1, 'd'))
      }
      programs.push({
        title: item.show.title,
        description: item.show.body,
        image: parseImage(item),
        start,
        stop
      })
    })

    return programs
  }
}

function parseImage(item) {
  return item.show.image ? item.show.image.href : null
}

function parseStart(item, date) {
  if (!item.startHour) return null

  return dayjs.tz(
    `${date.format('YYYY-MM-DD')} ${item.startHour}`,
    'YYYY-MM-DD HH:mm',
    'Asia/Jerusalem'
  )
}

function parseStop(item, date) {
  if (!item.endHour) return null

  return dayjs.tz(
    `${date.format('YYYY-MM-DD')} ${item.endHour}`,
    'YYYY-MM-DD HH:mm',
    'Asia/Jerusalem'
  )
}

function parseItems(content, date) {
  const data = JSON.parse(content)
  if (!Array.isArray(data)) return []
  let day = date.day() - 1
  day = day < 0 ? 6 : day

  return data.filter(item => item.day === day)
}
