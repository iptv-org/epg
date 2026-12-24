const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const timezone = require('dayjs/plugin/timezone')

dayjs.extend(utc)
dayjs.extend(timezone)

const API = 'https://cloud-jarvis.globo.com/graphql'

const headers = {
  accept: 'application/json',
  'x-tenant-id': 'globo-play',
  'x-platform-id': 'web',
  'x-device-id': 'desktop',
  'x-client-version': '4.20.0'
}

const EPG_QUERY =
  'query($mediaId:ID!,$date:Date!,$coordinates:CoordinatesData){broadcast(mediaId:$mediaId,coordinates:$coordinates){mediaId epgByDate(date:$date){entries{name metadata description startTime endTime liveBroadcast contentRating title{type genresNames releaseYear poster{web}}}}}}'

const CHANNELS_QUERY = '{broadcasts{mediaId media{headline} channel{name}}}'

module.exports = {
  site: 'globoplay.globo.com',
  days: 2,
  request: { headers },
  url({ channel, date }) {
    const { mediaId, coordinates } = parseSiteId(channel.site_id)
    const variables = { mediaId, date: date.format('YYYY-MM-DD') }
    if (coordinates) variables.coordinates = coordinates

    return buildUrl(EPG_QUERY, variables)
  },
  parser({ content, date }) {
    return parseItems(content, date).map(item => {
      const title = item.title || {}

      return {
        title: item.name,
        subTitle: parseSubTitle(item),
        description: item.description || null,
        category: title.genresNames || [],
        date: title.type === 'MOVIE' && title.releaseYear ? String(title.releaseYear) : null,
        image: title.poster && title.poster.web ? title.poster.web : null,
        rating: parseRating(item),
        start: dayjs.unix(item.startTime),
        stop: parseStop(item)
      }
    })
  },
  async channels() {
    const data = await axios
      .get(buildUrl(CHANNELS_QUERY), { headers })
      .then(r => r.data)
      .catch(console.error)
    if (!data || !data.data || !Array.isArray(data.data.broadcasts)) return []

    return data.data.broadcasts.map(broadcast => {
      return {
        site_id: broadcast.mediaId,
        name: parseChannelName(broadcast),
        lang: 'pt'
      }
    })
  }
}

// site_id is "<mediaId>" or "<mediaId>#<lat>,<long>". TV Globo has one schedule per affiliate
// and the API picks the affiliate from the coordinates; without them it returns the network
// schedule, where the local slots are named "Praça TV".
function parseSiteId(siteId) {
  const [mediaId, position] = String(siteId).split('#')
  if (!position) return { mediaId, coordinates: null }
  const [lat, long] = position.split(',')

  return { mediaId, coordinates: { lat, long } }
}

function buildUrl(query, variables = {}) {
  const params = new URLSearchParams({ query, variables: JSON.stringify(variables) })

  return `${API}?${params.toString()}`
}

function parseStop(item) {
  // the API ends a programme one second before the next one starts (19:39:59)
  const stop = (item.endTime + 1) % 60 === 0 ? item.endTime + 1 : item.endTime

  return dayjs.unix(stop)
}

function parseSubTitle(item) {
  // "metadata" carries the film's own title when "name" is the slot ("Sessão da Tarde - ...")
  if (!item.metadata || item.metadata === item.name) return null

  return item.metadata
}

function parseRating(item) {
  if (!item.contentRating) return null

  return { system: 'ClassInd', value: item.contentRating }
}

function parseChannelName(broadcast) {
  const headline = broadcast.media && broadcast.media.headline ? broadcast.media.headline : ''
  const name = headline.replace(/^Agora n[ao]s? /, '').trim()
  if (name === 'Globo') return 'TV Globo'

  return name || (broadcast.channel ? broadcast.channel.name : broadcast.mediaId)
}

function parseItems(content, date) {
  try {
    const data = JSON.parse(content)
    const broadcast = data && data.data ? data.data.broadcast : null
    if (!broadcast || !broadcast.epgByDate || !Array.isArray(broadcast.epgByDate.entries)) return []
    if (!date) return broadcast.epgByDate.entries

    // a day's grid opens with the programme that began the evening before, which the previous
    // day's grid lists too: keep only what starts on the requested day (Brazilian time)
    const day = date.format('YYYY-MM-DD')

    return broadcast.epgByDate.entries.filter(
      item => dayjs.unix(item.startTime).tz('America/Sao_Paulo').format('YYYY-MM-DD') === day
    )
  } catch {
    return []
  }
}
