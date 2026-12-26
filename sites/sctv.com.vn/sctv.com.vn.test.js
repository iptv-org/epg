const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
const { parser, request, url } = require('./sctv.com.vn.config.js')

dayjs.extend(utc)

const channel = { site_id: '94' }

it('can generate valid request', () => {
  const date = dayjs.utc('2026-12-18')

  expect(url).toBe('https://www.sctv.com.vn/WebMain/LichPhatSong/LayLichPhatSong')
  expect(request.method).toBe('POST')
  expect(request.data({ channel, date })).toEqual({
    maKenh: 94,
    ngay: '2026-12-18T00:00:00.000Z'
  })
})

it('can parse response', () => {
  const content = JSON.stringify({
    LichPhatSong: {
      EventList: [
        {
          StartTime: '00:50:00',
          EndTime: '01:45:00',
          Name: 'WILD AUSTRALIA (S1) : Australia hoang dã',
          ExtendedDescriptor: 'WILD AUSTRALIA (S1) : Australia hoang dã'
        },
        {
          StartTime: '23:30:00',
          EndTime: '24:00:00',
          Name: 'Chương trình cuối ngày'
        }
      ]
    }
  })
  const results = parser({ content, date: dayjs.utc('2026-12-18') }).map(program => ({
    ...program,
    start: program.start.toJSON(),
    stop: program.stop.toJSON()
  }))

  expect(results).toMatchObject([
    {
      title: 'WILD AUSTRALIA (S1) : Australia hoang dã',
      description: 'WILD AUSTRALIA (S1) : Australia hoang dã',
      start: '2026-12-17T17:50:00.000Z',
      stop: '2026-12-17T18:45:00.000Z'
    },
    {
      title: 'Chương trình cuối ngày',
      start: '2026-12-18T16:30:00.000Z',
      stop: '2026-12-18T17:00:00.000Z'
    }
  ])
})

it('can parse a program that ends after midnight', () => {
  const content = JSON.stringify({
    LichPhatSong: {
      EventList: [{ StartTime: '23:50:00', EndTime: '00:45:00', Name: 'PRIVATE EYES 2' }]
    }
  })
  const [program] = parser({ content, date: dayjs.utc('2026-12-18') })

  expect(program.start.toJSON()).toBe('2026-12-18T16:50:00.000Z')
  expect(program.stop.toJSON()).toBe('2026-12-18T17:45:00.000Z')
})

it('can handle empty guide', () => {
  expect(parser({ content: '', date: dayjs.utc() })).toEqual([])
})
