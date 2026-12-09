const cheerio = require('cheerio')
const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
dayjs.extend(utc)
dayjs.extend(timezone)

module.exports = {
  site: 'superguidatv.it',
  days: 3,
  url({ channel, date }) {
    let diff = date.diff(dayjs().utc().startOf('day'), 'd')
    let day = {
      0: 'oggi',
      1: 'domani',
      2: 'dopodomani'
    }

    return `https://www.superguidatv.it/programmazione-canale/${day[diff]}/guida-programmi-tv-${channel.site_id}/`
  },
  parser({ content, date }) {
    const programs = []
    const items = parseItems(content)
    items.forEach(item => {
      const $item = cheerio.load(item)
      const prev = programs[programs.length - 1]
      let start = parseStart($item, date)
      if (prev) {
        if (start < prev.start) {
          start = start.add(1, 'day')
          date = date.add(1, 'day')
        }
        prev.stop = start
      }
      const mins = parseDuration($item)
      const stop = start.add(mins || 30, 'minute') // the last program of the day has no next start: use the duration shown on the page
      programs.push({
        title: parseTitle($item),
        category: parseCategory($item),
        start,
        stop
      })
    })

    return programs
  },
  async channels() {
    const providers = [
      '',
      'premium/',
      'sky-intrattenimento/',
      'sky-sport/',
      'sky-cinema/',
      'sky-doc-e-lifestyle/',
      'sky-news/',
      'sky-bambini/',
      'sky-musica/',
      'sky-primafila/',
      'dazn/',
      'rsi/'
    ]
    // a provider page that no longer exists must not break the others
    const promises = providers.map(p =>
      axios.get(`https://www.superguidatv.it/canali/${p}`).catch(() => ({ data: '' }))
    )

    const channels = []
    await Promise.all(promises)
      .then(responses => {
        responses.forEach(r => {
          const $ = cheerio.load(r.data)

          $('a[href*="/guida-programmi-tv-"]').each((i, link) => {
            let [, site_id] = $(link)
              .attr('href')
              .match(/guida-programmi-tv-(.*)\/$/) || [null, null]
            let name = $(link).find('img').attr('alt') || $(link).text()
            name = name.trim()

            if (site_id && !channels.some(c => c.site_id === site_id)) {
              channels.push({
                lang: 'it',
                site_id,
                name
              })
            }
          })
        })
      })
      .catch(console.log)

    return channels
  }
}

function parseStart($item, date) {
  const hours = $item('p.sgtv-w-20').first().text().trim()

  return dayjs.tz(`${date.format('YYYY-MM-DD')} ${hours}`, 'YYYY-MM-DD HH:mm', 'Europe/Rome').utc()
}

function parseTitle($item) {
  return $item('p').eq(1).text().trim()
}

function parseCategory($item) {
  const eventType = $item('p').eq(2).text().trim()
  const [, category] = eventType.match(/(^[^(]+)/) || [null, '']

  return category.trim()
}

function parseItems(content) {
  const $ = cheerio.load(content)

  return $('p.sgtv-w-20')
    .filter((i, el) => /^\d{2}:\d{2}$/.test($(el).text().trim()))
    .map((i, el) => $.html($(el).parent().parent()))
    .toArray()
}

function parseDuration($item) {
  const m = $item('p').eq(2).text().match(/\((\d+)'\)/)

  return m ? parseInt(m[1]) : 0
}
