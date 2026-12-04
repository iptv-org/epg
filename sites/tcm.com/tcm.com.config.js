const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')

dayjs.extend(utc)

const RUNTIME_RE = /(?:^(\d+)\shrs?\s*)?(?:(\d+)\smins?)?$/

module.exports = {
  site: 'tcm.com',
  days: 1,
  url: ({ date, channel }) => {
    const params = new URLSearchParams({
      operationName: 'getTodayScheduleDetails',
      variables: JSON.stringify({
        filters: {
          brand: ['tcm'],
          title: null,
          // You could request all three channels in one request here
          feed: [channel.site_id],
          scheduleRange: {
            startDate: date.toISOString(),
            // The site by default only requests 1 day, but we could tell it
            // to get any number of days at once. It seems to just return up
            // to however many scheduled programmes they have
            endDate: date.add(1, 'd').toISOString(),
          },
        },
      }),
      extensions: JSON.stringify({
        persistedQuery: {
          version: 1,
          // constant, don't know how it's derived by the site
          sha256Hash: '078ff5f76a2439680952ae5ea3edbb64eb7f2f8a19fd12793fa3012d7fa80734',
        },
      }),
    })
    return `https://wme-gep-graphql-prod.wme-digital.com/graphql?${params}`
  },
  request: {
    method: 'GET',
    headers: {
      Accept: '*/*',
      Origin: 'https://www.tcm.com',
      Referer: 'https://www.tcm.com/',
      'User-Agent': 'Mozilla/5.0 (Macintosh Intel Mac OS X 10.15 rv:161.0) Gecko/20100101 Firefox/161.0',
    },
  },
  parser({ content }) {
    const programmes = []

    let data = []
    try {
      data = JSON.parse(content).data.details
      if (!Array.isArray(data)) return []
    } catch {
      return []
    }

    for (const item of data) {
      // this is a more accurate representation of the timeslot compared
      // to scheduledDuration which, while already in seconds, only represents
      // the film duration and does not include presenter foreword for instance.
      let runtime = 0
      const runtimeMatch = item.runtimeFormatted.match(RUNTIME_RE)
      // hours
      if (runtimeMatch?.[1]) runtime += Number(runtimeMatch[1]) * 60 * 60
      // minutes
      if (runtimeMatch?.[2]) runtime += Number(runtimeMatch[2]) * 60

      const title = item.title.en_US?.full ?? item.title.full
      const programme = {
        // film
        title: item.seasonName ?? title,
        subTitle: item.seasonName ? title : undefined,
        description: item.summary?.short,
        date: item.releaseYear,

        // broadcast
        start: dayjs.utc(item.scheduledTimestamp).toISOString(),
        // BUG: either this or `start` needs to be modified slightly; there can
        // be minor overlap in some cases. probably has something to do with the
        // runtime/duration discrepancy
        stop: dayjs
          .utc(item.scheduledTimestamp)
          .add(Number(item.scheduledDuration), 's')
          .toISOString(),
        length: { units: 'seconds', value: String(runtime || item.scheduledDuration) },
        categories: item.genres,
        rating: item.ratingCode,
        video: {
          present: 'yes',
          quality: item.quality === 'HD' ? 'HDTV' : 'SDTV',
        },
        // To my knowledge, TCM always has closed captions. I have no idea how
        // to "properly" describe embedded ATSC style CC so I'm just using the
        // below.
        subtitles: [{ type: 'closedcaptions', language: 'English' }],
      }

      if (item.titleId) {
        programme.url = `https://www.tcm.com/watchtcm/titles/${item.titleId}`
      }

      // unsure if there are more possible crew values
      if (item.castAndCrew?.Director) {
        programme.director = item.castAndCrew.Director.map(
          ({ person }) => `${person.firstName} ${person.lastName}`,
        )
      }
      if (item.castAndCrew?.Cast) {
        programme.actor = item.castAndCrew.Cast.map(
          // `role` is also available here but I didn't see a way to expose it
          ({ person }) => `${person.firstName} ${person.lastName}`,
        )
      }

      if (item.show?.images?.['16x9']) {
        programme.images = [{
          type: 'backdrop',
          orient: 'L',
          value: item.show.images['16x9'],
        }]
      } else if (item.show?.images?.['3x2']) {
        programme.images = [{
          type: 'backdrop',
          orient: 'L',
          value: item.show.images['3x2'],
        }]
      } else if (item.show?.featuredImage?.imageUrl) {
        programme.images = [{
          type: 'backdrop',
          orient: 'L',
          value: item.show.featuredImage.imageUrl,
        }]
      } else if (item.show?.images?.original) {
        programme.images = [{
          type: 'backdrop',
          orient: 'L',
          value: item.show.images.original,
        }]
      }

      programmes.push(programme)
    }

    return programmes
  }
}
