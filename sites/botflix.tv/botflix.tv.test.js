const { parser, url } = require('./botflix.tv.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-12-25', 'YYYY-MM-DD').startOf('d')
const channel = {
  site_id: 'BotflixKids.us@HD',
  xmltv_id: 'BotflixKids.us@HD',
  lang: 'en'
}

it('can generate valid url', () => {
  expect(url).toBe('https://botflix.tv/epg.xml')
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.xml'))
  const results = parser({ content, channel, date })

  expect(results.length).toBe(24)
  expect(results[0]).toMatchObject({
    title: 'Botflix Kids: 24/7 original cartoons',
    description: "Original children's cartoons, including Bot Babies.",
    category: 'Live',
    start: '2026-12-25T00:00:00.000Z',
    stop: '2026-12-25T01:00:00.000Z'
  })
  expect(results[23]).toMatchObject({
    title: 'Botflix Kids: 24/7 original cartoons',
    description: "Original children's cartoons, including Bot Babies.",
    category: 'Live',
    start: '2026-12-25T23:00:00.000Z',
    stop: '2026-12-26T00:00:00.000Z'
  })
})

it('can handle empty guide', () => {
  const results = parser({ content: '', channel, date })

  expect(results).toMatchObject([])
})
