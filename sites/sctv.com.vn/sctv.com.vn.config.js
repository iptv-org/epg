const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  Referer: 'https://www.sctv.com.vn/lich-phat-song'
}

module.exports = {
  site: 'sctv.com.vn',
  days: 2,
  url: 'https://www.sctv.com.vn/WebMain/LichPhatSong/LayLichPhatSong',
  request: {
    method: 'POST',
    headers,
    data({ channel, date }) {
      return {
        maKenh: Number(channel.site_id),
        ngay: date.toISOString()
      }
    }
  },
  parser({ content, date }) {
    return parseItems(content).map(item => {
      const start = parseTime(date, item.StartTime)
      let stop = parseTime(date, item.EndTime)
      if (stop.isBefore(start)) {
        stop = stop.add(24, 'h')
      }

      return {
        title: item.Name,
        description: item.ExtendedDescriptor || item.ShortDescriptor,
        start,
        stop
      }
    })
  },
  async channels() {
    const { data } = await axios.post(
      'https://www.sctv.com.vn/WebMain/Kenh/LayDSKenhCoLPS',
      {},
      { headers }
    )

    return data.DSKenh.filter(channel => channel.LichPhatSong).map(channel => ({
      name: channel.Ten,
      site_id: String(channel.Ma),
      lang: 'vi'
    }))
  }
}

function parseItems(content) {
  if (!content) return []

  try {
    const data = typeof content === 'string' ? JSON.parse(content) : content

    return data.LichPhatSong?.EventList || []
  } catch {
    return []
  }
}

function parseTime(date, time) {
  const [hours, minutes, seconds] = time.split(':').map(Number)
  const day = date.startOf('day').add(hours === 24 ? 1 : 0, 'day')
  const normalizedHours = hours === 24 ? 0 : hours

  return dayjs.tz(
    `${day.format('YYYY-MM-DD')} ${normalizedHours}:${minutes}:${seconds}`,
    'YYYY-MM-DD H:m:s',
    'Asia/Ho_Chi_Minh'
  )
}
