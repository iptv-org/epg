const { parser, url } = require('./redeseculo21.com.br.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
const axios = require('axios')

dayjs.extend(customParseFormat)
dayjs.extend(utc)
jest.mock('axios')

const date = dayjs.utc('2026-12-24', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: 'redeseculo21', xmltv_id: 'RedeSeculo21.br@SD' }
const load = name => fs.readFileSync(path.resolve(__dirname, '__data__', name), 'utf8')

axios.get.mockImplementation(requested => {
  if (requested === 'https://os.asj.org.br/api/public/programs/schedule/2026-12-23') {
    return Promise.resolve({ data: JSON.parse(load('content_previous_day.json')) })
  }

  return Promise.reject(new Error(`unexpected request: ${requested}`))
})

it('can generate valid url', () => {
  expect(url({ channel, date })).toBe(
    'https://os.asj.org.br/api/public/programs/schedule/2026-12-24'
  )
})

it('can parse response', async () => {
  let results = await parser({ content: load('content.json'), date })
  results = results.map(p => {
    p.start = p.start.toJSON()
    p.stop = p.stop.toJSON()

    return p
  })

  // the requested UTC day: three hours from the previous Brazilian day, then 00:00 to 21:00
  expect(results.length).toBe(50)
  expect(results[1]).toMatchObject({
    title: 'Terço das Mãos Ensanguentadas de Jesus',
    start: '2026-12-24T00:10:00.000Z',
    stop: '2026-12-24T01:30:00.000Z'
  })
  expect(results[5]).toMatchObject({
    title: 'Programa Mãos Ensanguentadas de Jesus',
    category: 'espiritualidade',
    start: '2026-12-24T03:00:00.000Z',
    stop: '2026-12-24T04:10:00.000Z'
  })
  expect(results[5].description).toContain('Mãos Ensanguentadas de Jesus')
  expect(results[5].image).toBe(
    'https://os.asj.org.br/api/public/programs/d993e8e4-ee2d-4b89-890c-4b3af4d983ce/image'
  )
  for (const program of results) {
    expect(program.start >= '2026-12-24T00:00:00.000Z').toBe(true)
    expect(program.start < '2026-12-25T00:00:00.000Z').toBe(true)
  }
})

it('ends the last programme of a day at midnight', async () => {
  const results = await parser({ content: load('content_previous_day.json') })
  const last = results[results.length - 1]

  expect(last.start.toJSON()).toBe('2026-12-24T02:45:00.000Z')
  expect(last.stop.toJSON()).toBe('2026-12-24T03:00:00.000Z')
})

it('can handle empty guide', async () => {
  const results = await parser({ content: load('no_content.json') })

  expect(results).toMatchObject([])
})
