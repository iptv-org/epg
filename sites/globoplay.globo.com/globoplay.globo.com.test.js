const { parser, url, request } = require('./globoplay.globo.com.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-12-23', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: '6120663#-22.9056,-47.0608' }

function params(value) {
  const { searchParams } = new URL(value)

  return {
    query: searchParams.get('query'),
    variables: JSON.parse(searchParams.get('variables'))
  }
}

it('can generate valid url', () => {
  const result = url({ channel, date })

  expect(result.startsWith('https://cloud-jarvis.globo.com/graphql?query=')).toBe(true)
  expect(params(result).query).toContain('broadcast(mediaId:$mediaId,coordinates:$coordinates)')
  expect(params(result).variables).toMatchObject({
    mediaId: '6120663',
    date: '2026-12-23',
    coordinates: { lat: '-22.9056', long: '-47.0608' }
  })
})

it('can generate valid url for a channel without coordinates', () => {
  const result = url({ channel: { site_id: '7339101' }, date })

  expect(params(result).variables).toStrictEqual({ mediaId: '7339101', date: '2026-12-23' })
})

it('can generate valid request headers', () => {
  expect(request.headers).toMatchObject({
    'x-tenant-id': 'globo-play',
    'x-platform-id': 'web'
  })
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.json'))
  let results = parser({ content, date })
  results = results.map(p => {
    p.start = p.start.toJSON()
    p.stop = p.stop.toJSON()

    return p
  })

  // 24 entries in the file; the first one began on the 22nd (23:55 in Brazil) and belongs to that day's grid
  expect(results.length).toBe(23)
  expect(results[0].title).toBe('Reapresentação - Lá Na Minha Terra')
  expect(results[12]).toMatchObject({
    title: 'Jornal Hoje',
    subTitle: null,
    description: 'Os destaques do dia no Brasil e no mundo, com apresentação de Roberto Kovalick.',
    category: ['Jornalismo'],
    rating: null,
    start: '2026-12-23T16:25:00.000Z',
    stop: '2026-12-23T17:45:00.000Z'
  })
  expect(results[12].image).toContain('2025-jornal-hoje-poster.jpg')
  expect(results[2]).toMatchObject({
    title: 'Corujão I - O Incrível Senhor Blunden',
    subTitle: 'O Incrível Senhor Blunden',
    category: [],
    image: null,
    rating: { system: 'ClassInd', value: '12' },
    start: '2026-12-23T05:10:00.000Z',
    stop: '2026-12-23T05:50:00.000Z'
  })
  expect(results[22]).toMatchObject({
    title: 'Roberto Carlos - Saber Viver',
    rating: { system: 'ClassInd', value: 'L' },
    start: '2026-12-24T01:40:00.000Z',
    stop: '2026-12-24T03:15:00.000Z'
  })
})

it('can handle empty guide', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/no_content.json'))
  const results = parser({ content, date })

  expect(results).toMatchObject([])
})

it('can handle an error response', () => {
  const results = parser({
    content: '{"errors":[{"message":"network timeout"}],"data":null}',
    date
  })

  expect(results).toMatchObject([])
})
