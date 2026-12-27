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
    // e.g. 11_1868 is EPTV Campinas, which only exists in city 11
    const city = String(channel.site_id).split('_')[0]
    // dh_inicio is Brazilian time (America/Sao_Paulo) although it ends in "Z", so the requested
    // UTC day is asked for in that time: 2025-08-13 is 2025-8-12T21:00 to 2025-8-13T20:59.
    // Asking with the UTC clock returned 03:00 to 03:00 UTC and left the first three hours of
    // the first day (the Brazilian evening) without programmes.
    const from = dayjs.utc(date.valueOf()).tz('America/Sao_Paulo')

    return `https://programacao.claro.com.br/gatekeeper/exibicao/select?q=id_revel:(${
      channel.site_id
    })+AND+id_cidade:${city}&wt=json&rows=100000&start=0&sort=id_canal+asc,dh_inicio+asc&fl=dh_fim+dh_inicio+st_titulo+titulo+id_programa+id_canal+id_cidade&fq=dh_inicio:[${from.format(
      'YYYY-M-D[T]HH:mm:ss[Z]'
    )}+TO+${from.add(1, 'd').subtract(1, 'm').format('YYYY-M-D[T]HH:mm:ss[Z]')}]`
  },
  parser({ content }) {
    const items = parseItems(content)

    return items.map(item => {
      return {
        title: item.titulo,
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
    return data.response.docs
  } catch {
    return []
  }
}
