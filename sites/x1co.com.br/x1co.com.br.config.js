const parser = require('epg-parser')
const iconv = require('iconv-lite')

module.exports = {
  site: 'x1co.com.br',
  days: 2,
  url: 'https://epg.x1co.com.br/epg.xml',
  request: {
    responseType: 'arraybuffer'
  },
  parser({ content, buffer, channel, date }) {
    let programs = []
    const items = parseItems(buffer || content, channel, date)
    items.forEach(item => {
      programs.push({
        title: item.title?.[0]?.value,
        subTitle: item.subTitle?.[0]?.value,
        category: item.category?.[0]?.value,
        description: item.desc?.[0]?.value,
        start: item.start,
        stop: item.stop
      })
    })

    return programs
  },
  channels() {
    return [
      {
        name: 'NickOnline',
        site_id: 'nickonline.br',
        xmltv_id: 'NickOnline.br',
        lang: 'pt'
      }
    ]
  }
}

function parseItems(content, channel, date) {
  const xml = decodeContent(content)
  const { programs } = parser.parse(xml)

  return programs.filter(p => p.channel === channel.site_id && date.isSame(p.start, 'day'))
}

function decodeContent(content) {
  if (typeof content === 'string') return content

  const declaration = content.toString('latin1').match(/encoding=["']([^"']+)["']/i)?.[1]
  const encoding = declaration?.toLowerCase() === 'windows-1252' ? 'win1252' : 'utf8'

  return iconv.decode(content, encoding)
}
