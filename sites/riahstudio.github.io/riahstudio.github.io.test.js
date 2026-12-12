const { parser, url } = require('./riahstudio.github.io.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const customParseFormat = require('dayjs/plugin/customParseFormat')
dayjs.extend(customParseFormat)
dayjs.extend(utc)

const date = dayjs.utc('2026-12-10', 'YYYY-MM-DD').startOf('d')
const channel = { site_id: 'RiahTV.us' }

it('can generate valid url', () => {
  expect(url).toBe('https://riahstudio.github.io/riah-tv/guide.xml')
})

it('can parse response', () => {
  const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.xml'))

  const results = parser({ content, channel, date })

  expect(results.length).toBe(52)
  expect(results[0]).toMatchObject({
    title: [{ lang: 'en', value: 'Felix the Cat in Astronomeous' }],
    description: [{ lang: 'en', value: '1928 · Public domain · from archive.org' }],
    category: [
      { lang: 'en', value: 'Animation' },
      { lang: 'en', value: 'Short' }
    ],
    start: '2026-12-10T00:16:00.000Z',
    stop: '2026-12-10T00:22:59.000Z'
  })
  expect(results[51]).toMatchObject({
    title: [{ lang: 'en', value: 'The Floorwalker' }],
    description: [{ lang: 'en', value: '1916 · Public domain · from commons.wikimedia.org' }],
    category: [
      { lang: 'en', value: 'Comedy' },
      { lang: 'en', value: 'Short' }
    ],
    start: '2026-12-10T23:39:30.000Z',
    stop: '2026-12-11T00:08:49.000Z'
  })
})

it('can handle empty guide', () => {
  const results = parser({ content: '' })

  expect(results).toMatchObject([])
})
