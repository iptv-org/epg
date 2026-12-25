const { parser, url } = require('./tubitv.com.config.js')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')

dayjs.extend(utc)

const date = dayjs.utc('2026-12-25').startOf('d')
const channel = { site_id: '400000121' }

it('can generate valid url', () => {
  const value = url({ channel, date })
  expect(value).toContain(
    'https://epg-cdn.production-public.tubi.io/content/epg/programming?'
  )
  expect(value).toContain('content_id=400000121')
  expect(value).toContain('lookahead=1')
})

it('can parse response', () => {
  const result = parser({
    date,
    content: JSON.stringify({
      rows: [
        {
          programs: [
            {
              title: '7 DAYS',
              episode_title: 'Boris Said, Sonoma',
              description: 'Behind the scenes',
              images: { landscape: ['https://example.com/image.jpg'] },
              season_number: 2006,
              episode_number: 16,
              year: '2006',
              ratings: [{ system: 'tvpt', value: 'TV-PG' }],
              start_time: '2026-12-25T17:34:59Z',
              end_time: '2026-12-25T18:03:08Z'
            }
          ]
        }
      ]
    })
  }).map(program => ({
    ...program,
    start: program.start.toJSON(),
    stop: program.stop.toJSON()
  }))

  expect(result[0]).toMatchObject({
    title: '7 DAYS',
    sub_title: 'Boris Said, Sonoma',
    description: 'Behind the scenes',
    image: 'https://example.com/image.jpg',
    season: 2006,
    episode: 16,
    date: '2006',
    rating: { system: 'tvpt', value: 'TV-PG' },
    start: '2026-12-25T17:34:59.000Z',
    stop: '2026-12-25T18:03:08.000Z'
  })
})

it('can handle empty guide', () => {
  expect(parser({ date, content: '' })).toEqual([])
  expect(parser({ date, content: '{"rows":[]}' })).toEqual([])
})
