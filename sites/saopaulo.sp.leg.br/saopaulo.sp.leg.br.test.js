const { parser, url } = require('./saopaulo.sp.leg.br.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(customParseFormat)
dayjs.extend(utc)

const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.html'), 'utf8')
const toJSON = p => ({ ...p, start: p.start.toJSON(), stop: p.stop.toJSON() })

it('can generate valid url', () => {
  expect(url).toBe('https://www.saopaulo.sp.leg.br/redecamara/programas/')
})

it('can parse response', () => {
  // a Thursday: the fourth panel
  const date = dayjs.utc('2026-12-24', 'YYYY-MM-DD').startOf('d')
  const results = parser({ content, date }).map(toJSON)

  expect(results.length).toBe(37)
  expect(results[0]).toMatchObject({
    title: 'Divercidade',
    start: '2026-12-24T03:00:00.000Z',
    stop: '2026-12-24T03:30:00.000Z'
  })
  expect(results[36]).toMatchObject({
    title: 'Sampa Cast',
    start: '2026-12-25T02:30:00.000Z',
    stop: '2026-12-25T03:00:00.000Z'
  })
})

it('uses the last panel on Sundays', () => {
  const date = dayjs.utc('2026-12-27', 'YYYY-MM-DD').startOf('d')
  const results = parser({ content, date }).map(toJSON)

  expect(results.length).toBe(41)
  expect(results[0]).toMatchObject({
    title: 'Repórter do Futuro',
    start: '2026-12-27T03:00:00.000Z',
    stop: '2026-12-27T03:30:00.000Z'
  })
})

it('can handle empty guide', () => {
  const date = dayjs.utc('2026-12-24', 'YYYY-MM-DD').startOf('d')
  const empty = fs.readFileSync(path.resolve(__dirname, '__data__/no_content.html'), 'utf8')

  expect(parser({ content: empty, date })).toMatchObject([])
})
