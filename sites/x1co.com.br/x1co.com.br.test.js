const { parser, url } = require('./x1co.com.br.config.js')
const fs = require('fs')
const path = require('path')
const iconv = require('iconv-lite')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-05-04', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: 'nickonline.br' }

it('can generate valid url', () => {
  expect(url).toBe('https://epg.x1co.com.br/epg.xml')
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.xml'))

  const results = parser({
    content: 'ignored by windows-1252 buffer',
    buffer: content,
    channel,
    date
  })

  expect(results.length).toBe(46)
  expect(results[0]).toMatchObject({
    title: 'Bob Esponja',
    subTitle: 'T13 Ep1',
    description: 'Bob Esponja — T13 Ep1',
    category: 'Infantil',
    start: '2026-05-04T00:02:39.000Z',
    stop: '2026-05-04T00:14:06.000Z'
  })
  expect(results[45]).toMatchObject({
    title: 'Tainá e Os Guardiões da Amazônia',
    category: 'Infantil',
    start: '2026-05-04T11:28:01.000Z',
    stop: '2026-05-04T11:39:41.000Z'
  })
})

it('can handle empty guide', () => {
  const results = parser({ content: '' })

  expect(results).toMatchObject([])
})

it('can decode windows-1252 response', () => {
  const content = iconv.encode(
    '<?xml version="1.0" encoding="windows-1252"?>' +
      '<tv><programme start="20260504000239 -0300" stop="20260504001406 -0300" ' +
      'channel="nickonline.br"><title lang="pt">Calça Quadrada</title>' +
      '<sub-title lang="pt">No Fundo Do Poço</sub-title>' +
      '<desc lang="pt">Bob Esponja — Calça Quadrada</desc>' +
      '<category lang="pt">Infantil</category></programme></tv>',
    'win1252'
  )

  const results = parser({
    content: 'ignored by windows-1252 buffer',
    buffer: content,
    channel,
    date
  })

  expect(results[0]).toMatchObject({
    title: 'Calça Quadrada',
    subTitle: 'No Fundo Do Poço',
    description: 'Bob Esponja — Calça Quadrada'
  })
})
