const parser = require('epg-parser')

module.exports = {
  site: 'botflix.tv',
  days: 7,
  url: 'https://botflix.tv/epg.xml',
  request: {
    cache: {
      ttl: 60 * 60 * 1000 // 1 hour
    }
  },
  parser({ content, channel, date }) {
    const programs = []
    const items = parseItems(content, channel, date)
    items.forEach(item => {
      programs.push({
        title: item.title?.[0]?.value,
        description: decodeApos(item.desc?.[0]?.value),
        category: item.category?.[0]?.value,
        start: item.start,
        stop: item.stop
      })
    })

    return programs
  }
}

function parseItems(content, channel, date) {
  if (!content) return []

  const { programs } = parser.parse(content)

  return programs.filter(p => p.channel === channel.site_id && date.isSame(p.start, 'day'))
}

function decodeApos(value) {
  return typeof value === 'string' ? value.replace(/&apos;/g, "'") : value
}
