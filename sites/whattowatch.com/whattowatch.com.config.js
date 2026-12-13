const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')

dayjs.extend(utc)

const API_ENDPOINT = 'https://api.tv-guide.future.sensi.link'
const CHANNELS_WITHOUT_SCHEDULE = new Set([
  '0e6e7562-f591-558b-a78d-05f380a165ff',
  '07a10167-d0f9-5610-9bcd-b0fbc64eff42',
  '1becf3d9-8f7a-5b7e-bd02-278fb4a3cc74',
  '26d85d97-383e-5e55-85b8-0ca2a86786c5',
  '2dec6178-0867-5b8d-89db-f7ecdaf1b76d',
  '3163d76a-108b-5b84-af90-eaad5531c633',
  '33017888-1cb5-5edc-9236-079eb7562f47',
  '37f6c091-46bc-51f2-b7ca-d8f2a2a361e8',
  '44ebdf35-5683-55c8-9023-64ce66a11428',
  '4a753d36-ca87-5f49-abe4-b72ca9b234d5',
  '538e4786-ea3b-5ab2-8336-94d0077a17b1',
  '57b61c39-40da-508f-9efa-b901736dfc7d',
  '5cf5cad4-f772-5594-8f04-66bf5dc0a9b5',
  '64094e49-fc31-5e51-97d7-8ce27054d904',
  '6a942610-68a7-5034-82a2-bc2bcbccbde1',
  '84459dbb-8b77-5126-a0eb-fdd1a1551963',
  '92a201c0-d879-5882-bf74-fa19267f5df3',
  '9218a10f-2fca-5793-9f56-fb5f2a352188',
  '97f1b34a-7cb5-5410-bbf2-9bec1b0e9f03',
  '9b3eb4e0-37a4-52b7-bc92-c5d30597c0f2',
  'a9dce487-9cd1-5f1f-9e40-464c2c7dba76',
  'a9fc24a1-94dd-5682-9351-ecafb67b2cf9',
  'a07d4a2c-1231-5aff-abdb-eb2c3a056c7b',
  'cb184cdd-0568-566c-872f-80007336f649',
  'd05733e3-63ec-58b7-9945-d51080c7bce5',
  'd5658de9-0fc7-50a2-af81-9bea10d49368',
  'dc5ee50c-ffc7-534b-878a-867a3fc9dcad',
  'e5bf1b89-396f-511b-99f7-fa126fe306a2',
  'ecf522b9-fa59-5587-a5e4-c5965de19efc',
  'e059dbba-8617-575f-a0af-65c75331dd1e',
  'f5ce14f4-0ec7-525d-a02e-50e746aacde8',
  'fc9847d1-1040-5a99-9882-7ab3702add46',
  'fd31cd49-b4c9-55f1-83a4-ad30e88026e9',
  'fd52f2f9-6292-55a3-8578-84e3722c1034',
  'fe65fb39-eb39-50b2-afaf-89e08e59d927'
])

module.exports = {
  site: 'whattowatch.com',
  days: 14,
  request: {
    headers: {
      accept: 'application/json'
    },
    cache: {
      ttl: 24 * 60 * 60 * 1000
    }
  },
  url({ channel, date }) {
    const start = date.startOf('d').unix()
    const end = date.add(1, 'd').startOf('d').unix()

    return `${API_ENDPOINT}/schedules/${channel.site_id}/${start}/${end}`
  },
  parser({ content }) {
    let data
    try {
      data = JSON.parse(content)
    } catch {
      return []
    }
    if (!Array.isArray(data)) return []

    return data
      .sort((a, b) => a.timestamp - b.timestamp)
      .map(item => ({
        title: item.title,
        sub_title: parseSubTitle(item),
        description: parseDescription(item),
        categories: item.assets?.category ? [item.assets.category] : [],
        season: item.assets?.season ?? null,
        episode: item.assets?.number ?? null,
        actors: Array.isArray(item.assets?.contributor) ? item.assets.contributor : [],
        image: item.media || null,
        start: dayjs.unix(item.timestamp).utc(),
        stop: dayjs.unix(item.endTimestamp).utc()
      }))
  },
  async channels() {
    const platforms = await axios
      .get(`${API_ENDPOINT}/platforms`)
      .then(response => response.data?.platforms)
    if (!Array.isArray(platforms)) throw new Error('Unable to load WhatToWatch platforms')

    const channels = new Map()
    for (const platform of platforms) {
      if (!Array.isArray(platform.regions)) continue

      for (const region of platform.regions) {
        const items = await axios
          .get(`${API_ENDPOINT}/channels/${platform.id}/${region.id}`)
          .then(response => response.data)
        if (!Array.isArray(items)) continue

        for (const item of items) {
          if (CHANNELS_WITHOUT_SCHEDULE.has(item.id) || channels.has(item.id)) continue

          channels.set(item.id, {
            lang: 'en',
            site_id: item.id,
            name: item.title,
            logo: item.media
          })
        }
      }
    }

    return Array.from(channels.values())
  }
}

function parseDescription(item) {
  const summary = item.summary || item.assets?.summary || {}

  return summary.long || summary.medium || summary.short || null
}

function parseSubTitle(item) {
  const title = item.assets?.title

  return title && title !== item.title ? title : null
}
