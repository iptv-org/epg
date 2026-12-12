const parser = require('epg-parser')

module.exports = {
  site: 'riahstudio.github.io',
  days: 2,
  url: 'https://riahstudio.github.io/riah-tv/guide.xml',
  request: {
    cache: {
      ttl: 60 * 60 * 1000 // 1h
    },
    maxContentLength: 20 * 1024 * 1024 // 20 MB
  },
  parser({ content, channel, date }) {
    let programs = []
    const items = parseItems(content, channel, date)
    items.forEach(item => {
      programs.push({
        title: item.title,
        description: item.desc,
        category: item.category,
        start: item.start,
        stop: item.stop
      })
    })

    return programs
  },
  channels() {
    return [
      {
        name: 'Riah TV',
        site_id: 'RiahTV.us',
        lang: 'en',
        xmltv_id: 'RiahTV.us@HD'
      }
    ]
  }
}

function parseItems(content, channel, date) {
  const { programs } = parser.parse(content)

  return programs.filter(p => p.channel === channel.site_id && date.isSame(p.start, 'day'))
}
