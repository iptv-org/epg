const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')
const customParseFormat = require('dayjs/plugin/customParseFormat')
const axios = require('axios')

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(customParseFormat)

module.exports = {
  site: 'claro.com.br',
  url({ channel, date }) {
    // site_id is "<id_cidade>_<id_canal>" (the API's id_revel): Claro lineups differ per city,
    // e.g. 11_1868 is EPTV Campinas, which only exists in city 11.
    // "<id_canal>" alone means any city: the rows come grouped by city and the parser keeps one.
    const [city, id] = String(channel.site_id).split('_')
    const query = id
      ? `id_revel:(${channel.site_id})+AND+id_cidade:${city}&rows=100000`
      : `id_canal:${city}&rows=1000`
    // dh_inicio is Brazilian time (America/Sao_Paulo) although it ends in "Z", so the requested
    // UTC day is asked for in that time: 2025-08-13 is 2025-8-12T21:00 to 2025-8-13T20:59.
    // Asking with the UTC clock returned 03:00 to 03:00 UTC and left the first three hours of
    // the first day (the Brazilian evening) without programmes.
    const from = dayjs.utc(date.valueOf()).tz('America/Sao_Paulo')
    // A programme belongs to the day in which it ends. By its start, the one on air when the
    // first day begins was missing. Each programme still comes on one day only.
    const format = 'YYYY-M-D[T]HH:mm:ss[Z]'
    const window = `${from.add(1, 'm').format(format)}+TO+${from.add(1, 'd').format(format)}`

    return `https://programacao.claro.com.br/gatekeeper/exibicao/select?q=${query}&wt=json&start=0&sort=id_cidade+asc,dh_inicio+asc&fl=dh_fim+dh_inicio+st_titulo+titulo+genero+id_programa+id_canal+id_cidade&fq=dh_fim:[${window}]`
  },
  parser({ content }) {
    const items = parseItems(content)

    return items.map(item => {
      return {
        title: item.titulo,
        category: item.genero || null,
        start: parseTime(item.dh_inicio),
        stop: parseTime(item.dh_fim)
      }
    })
  },
  async channels({ city = 1 } = {}) {
    const data = await axios
      .get(
        `https://programacao.claro.com.br/gatekeeper/canal/select?q=id_cidade:${city}&rows=300&wt=json&sort=cn_canal+asc&fl=id_canal+st_canal+cn_canal+nome+url_imagem+id_cidade&fq=nome:*&fq=id_categoria:*`
      )
      .then(r => r.data)
      .catch(console.error)

    return data.response.docs.map(channel => {
      return {
        site_id: `${channel.id_cidade}_${channel.id_canal}`,
        name: channel.nome,
        lang: 'pt'
      }
    })
  }
}

function parseTime(time) {
  return dayjs.tz(time, 'YYYY-M-D[T]HH:mm[Z]', 'America/Sao_Paulo')
}

function parseItems(content) {
  try {
    const data = JSON.parse(content)
    if (!data || !data.response || !Array.isArray(data.response.docs)) return []
    const docs = data.response.docs

    return docs.filter(doc => doc.id_cidade === docs[0].id_cidade)
  } catch {
    return []
  }
}
