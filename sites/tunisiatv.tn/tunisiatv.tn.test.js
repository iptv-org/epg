const axios = require('axios')
const dayjs = require('dayjs')
const fs = require('fs')
const path = require('path')
const { channels, parser, url } = require('./tunisiatv.tn.config.js')

jest.mock('axios')

const date = dayjs.utc('2027-01-02')
const channel = {
  site_id: '69c58aac8d6cac7a55cd2e09/الوطنية 1',
  xmltv_id: 'ElWatania1.tn@SD',
  lang: 'ar',
  name: 'الوطنية 1'
}

function fixture(name) {
  return fs.readFileSync(path.join(__dirname, '__data__', name + '.html'), 'utf8')
}

it('builds the Arabic schedule URL for the requested weekday and channel', () => {
  expect(decodeURI(url({ channel, date }))).toBe(
    'https://www.tunisiatv.tn/ar/programme/6/69c58aac8d6cac7a55cd2e09/الوطنية 1'
  )
  expect(url({ channel, date: date.add(1, 'day') })).toContain('/programme/0/')
})

it('discovers both channels through the Next.js redirect and channel selector', async () => {
  axios.get.mockResolvedValueOnce({ data: fixture('redirect') })
  axios.get.mockResolvedValueOnce({ data: fixture('watania1') })
  expect(await channels()).toEqual([
    channel,
    {
      site_id: '69c593d18d6cac7a55cd575c/الوطنية 2',
      xmltv_id: 'ElWatania2.tn@SD',
      lang: 'ar',
      name: 'الوطنية 2'
    }
  ])
  expect(axios.get).toHaveBeenLastCalledWith(url({ channel, date }), expect.any(Object))
})

it('parses Tunis local time, inclusive end minutes and Arabic metadata', () => {
  const programs = parser({ content: fixture('watania1'), date })
  expect(programs).toHaveLength(35)
  expect(programs[1]).toMatchObject({
    title: 'القرآن الكريم',
    description: 'تلاوة لما تيسر من آيات الذكر الحكيم',
    icon: 'https://api.wataniaplus.tunisiatv.tn/uploads/program/landscape-3Bte7UvD.jpg'
  })
  expect(programs[1].start.toISOString()).toBe('2027-01-02T05:02:00.000Z')
  expect(programs[1].stop.toISOString()).toBe('2027-01-02T05:20:00.000Z')
  expect(programs[25].stop.toISOString()).toBe('2027-01-02T23:00:00.000Z')
  expect(programs[26].start.format()).toBe('2027-01-03T00:00:00+01:00')
  expect(programs[34].stop.toISOString()).toBe('2027-01-03T05:00:00.000Z')
})

it('keeps the two simultaneous football broadcasts on Watania 2', () => {
  const programs = parser({ content: fixture('watania2'), date })
  expect(programs).toHaveLength(19)
  expect(programs[11].category).toBe('كرة القدم')
  expect(programs[11].title).not.toBe(programs[12].title)
  expect(programs[11].start.isSame(programs[12].start)).toBe(true)
  expect(programs[18].stop.toISOString()).toBe('2027-01-02T23:00:00.000Z')
})

it('handles a single broadcast spanning midnight and skips invalid cards', () => {
  const content = `<section class="schedule">
    <div class="card-md-list"><time>27:00 - 28:00</time><h3>Invalid</h3></div>
    <div class="card-md-list"><time>23:45 - 00:14</time><h3>News</h3></div>
  </section>`
  const programs = parser({ content, date })
  expect(programs).toHaveLength(1)
  expect(programs[0].stop.format()).toBe('2027-01-03T00:15:00+01:00')
})

it('ignores empty pages and schedules returned for another weekday', () => {
  expect(parser({ content: '', date })).toEqual([])
  expect(parser({ content: fixture('watania1'), date: date.add(1, 'day') })).toEqual([])
})
