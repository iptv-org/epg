const { channels, parser, url } = require('./whattowatch.com.config.js')
const axios = require('axios')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')

dayjs.extend(utc)

jest.mock('axios')

const date = dayjs.utc('2026-12-12').startOf('d')
const channel = {
  site_id: 'c0110235-9875-5230-989f-93a04286d4aa'
}

it('can generate valid url', () => {
  expect(url({ channel, date })).toBe(
    'https://api.tv-guide.future.sensi.link/schedules/c0110235-9875-5230-989f-93a04286d4aa/1797033600/1797120000'
  )
})

it('can parse response', () => {
  const result = parser({
    content: JSON.stringify([
      {
        title: 'The Famous Finish Line',
        timestamp: 1797097500,
        endTimestamp: 1797100200,
        media: 'https://example.com/program.jpg',
        summary: {
          short: 'Short description',
          medium: 'Medium description'
        },
        assets: {
          title: 'Episode 6',
          category: 'entertainment',
          season: 1,
          number: 6,
          contributor: ['Sarah Greene', 'Roman Kemp']
        }
      }
    ])
  }).map(program => ({
    ...program,
    start: program.start.toJSON(),
    stop: program.stop.toJSON()
  }))

  expect(result[0]).toMatchObject({
    title: 'The Famous Finish Line',
    sub_title: 'Episode 6',
    description: 'Medium description',
    categories: ['entertainment'],
    season: 1,
    episode: 6,
    actors: ['Sarah Greene', 'Roman Kemp'],
    image: 'https://example.com/program.jpg',
    start: '2026-12-12T17:45:00.000Z',
    stop: '2026-12-12T18:30:00.000Z'
  })
})

it('can load and deduplicate channels from all platform regions', async () => {
  axios.get
    .mockResolvedValueOnce({
      data: {
        platforms: [
          {
            id: 'platform-id',
            title: 'Sky HD',
            regions: [
              { id: 'region-id', title: 'London' },
              { id: 'other-region-id', title: 'London (Essex)' }
            ]
          }
        ]
      }
    })
    .mockResolvedValueOnce({
      data: [
        {
          id: 'channel-id',
          title: 'BBC One London HD',
          media: 'https://example.com/channel.png'
        },
        {
          id: '07a10167-d0f9-5610-9bcd-b0fbc64eff42',
          title: 'Nickelodeon +1',
          media: 'https://example.com/nickelodeon-plus-one.png'
        }
      ]
    })
    .mockResolvedValueOnce({
      data: [
        {
          id: 'channel-id',
          title: 'BBC One London HD',
          media: 'https://example.com/channel.png'
        }
      ]
    })

  await expect(channels()).resolves.toEqual([
    {
      lang: 'en',
      site_id: 'channel-id',
      name: 'BBC One London HD',
      logo: 'https://example.com/channel.png'
    }
  ])
})

it('can handle empty guide', () => {
  expect(parser({ content: '' })).toEqual([])
  expect(parser({ content: '{}' })).toEqual([])
})
