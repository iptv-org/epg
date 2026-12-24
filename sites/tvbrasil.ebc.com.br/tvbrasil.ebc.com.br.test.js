const { parser, url } = require('./tvbrasil.ebc.com.br.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')

dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-12-25', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: '2', xmltv_id: 'TVBrasil.br@SD' }

it('can generate valid url', () => {
  expect(url({ channel, date })).toBe('https://tvbrasil.ebc.com.br/programacao/20261225/2')
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.html'), 'utf8')
  const results = parser({ content, date }).map(p => {
    p.start = p.start.toJSON()
    p.stop = p.stop.toJSON()

    return p
  })

  expect(results.length).toBe(49)
  expect(results[0]).toMatchObject({
    title: 'Especiais TV Brasil',
    url: 'https://tvbrasil.ebc.com.br/especiaistvbrasil',
    start: '2026-12-25T03:00:00.000Z',
    stop: '2026-12-25T04:30:00.000Z'
  })
  // the next row has no title: it ends this programme and leaves a gap
  expect(results[1]).toMatchObject({
    title: 'Um Milagre',
    rating: { system: 'ClassInd', value: '12 anos' },
    start: '2026-12-25T04:30:00.000Z',
    stop: '2026-12-25T05:30:00.000Z'
  })
  expect(results[2].start).toBe('2026-12-25T06:30:00.000Z')
  expect(results[48]).toMatchObject({
    title: 'Sem Censura',
    start: '2026-12-26T02:30:00.000Z',
    stop: '2026-12-26T03:00:00.000Z'
  })
})

it('can handle empty guide', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/no_content.html'), 'utf8')

  expect(parser({ content, date })).toMatchObject([])
})
