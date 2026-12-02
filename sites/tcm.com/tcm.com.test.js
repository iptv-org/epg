const { parser, url } = require('./tcm.com.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-12-02', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: 'tcm', xmltv_id: 'TCM.us@East' }

it('can return valid url', () => {
  expect(url({ channel, date })).toBe('https://wme-gep-graphql-prod.wme-digital.com/graphql?operationName=getTodayScheduleDetails&variables=%7B%22filters%22%3A%7B%22brand%22%3A%5B%22tcm%22%5D%2C%22title%22%3Anull%2C%22feed%22%3A%5B%22tcm%22%5D%2C%22scheduleRange%22%3A%7B%22startDate%22%3A%222026-12-02T00%3A00%3A00.000Z%22%2C%22endDate%22%3A%222026-12-03T00%3A00%3A00.000Z%22%7D%7D%7D&extensions=%7B%22persistedQuery%22%3A%7B%22version%22%3A1%2C%22sha256Hash%22%3A%22078ff5f76a2439680952ae5ea3edbb64eb7f2f8a19fd12793fa3012d7fa80734%22%7D%7D')
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.json'))
  let results = parser({ content, date, channel })

  expect(results[0]).toMatchObject({
    start: '2026-12-02T01:00:00.000Z',
    stop: '2026-12-02T03:30:08.000Z',
    title: 'The Grapes of Wrath',
    description: 'Depression-era farmers leave drought-stricken Oklahoma during the Dust Bowl in search for better lives in California.',
    categories: ['Drama'],
    date: 1940,
    url: 'https://www.tcm.com/watchtcm/titles/76817',
  })
})

it('can handle empty guide', () => {
  const results = parser({ content: JSON.stringify({ data: { details: [] }}) })
  expect(results).toMatchObject([])
})

it('can handle bad response', () => {
  const results = parser({
    content: JSON.stringify({
      errors: [{
        message: 'Generic error message',
        extensions: { code: 'BAD_REQUEST' },
      }],
    }),
  })
  expect(results).toMatchObject([])
})
