const { parser, url, request, channels } = require('./kayosports.com.au.config.js')
const fs = require('fs')
const path = require('path')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')
dayjs.extend(utc)

const endpoint = 'https://rail-router.discovery.indazn.com/jp/v11/Rail?platform=web&id=Livetvschedule&country=au&brand=kayo&languageCode=en'
const content = fs.readFileSync(path.resolve(__dirname, '__data__/content.json'), 'utf8')
const response = JSON.parse(content)

const tiles = Array.isArray(response.Tiles)
  ? response.Tiles.filter(tile => tile && tile.LinearSchedule)
  : []

const channel = {
  site_id: 'jo74ryszmcvd1pzmbzp50q84a',
  xmltv_id: 'FoxCricket.au',
  lang: 'en'
}

const date = dayjs.utc('2027-01-02').startOf('day')

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function expectedImage(image) {
  if (!image?.Id || !image.ImageMimeType) return null
  return 'https://image.discovery.indazn.com/jp/v3/linear-channel/none/' +
    image.Id + '/contain/center/center/none/100/0/0/' +
    image.ImageMimeType + '/image?brand=kayo'
}

function sourceTime(value) {
  if (typeof value !== 'string' || !value) return null
  const time = dayjs.utc(value)
  return time.isValid() ? time.toISOString() : null
}

function sourceSlots(tile) {
  const { Now, Next, Later } = tile.LinearSchedule
  const slots = new Map()
  for (const entry of [Now, Next, ...(Array.isArray(Later) ? Later : [])]) {
    if (!entry) continue
    const start = sourceTime(entry.Start)
    const stop = sourceTime(entry.End)
    if (!start || !stop || start >= stop || !(text(entry.Title) || text(entry.EpisodeTitle))) continue
    const key = start + ':' + stop
    if (!slots.has(key)) slots.set(key, entry)
  }
  return slots
}

it('can generate valid url', () => {
  expect(url({ channel, date })).toBe(endpoint)
  expect(url({ channel: { site_id: 'another-channel' }, date: date.add(1, 'day') })).toBe(endpoint)
})

it('enables caching for the common endpoint', () => {
  expect(request.cache).toEqual({ interpretHeader: false })
})

it('contains a representative captured linear schedule', () => {
  expect(response.Id).toBe('LinearChannels')
  expect(Array.isArray(response.Tiles)).toBe(true)
  expect(tiles.length).toBeGreaterThan(1)
  expect(tiles.some(tile => tile.AssetId === channel.site_id)).toBe(true)
  const ids = tiles.map(tile => tile.AssetId)
  expect(new Set(ids).size).toBe(ids.length)
  for (const tile of tiles) {
    expect(tile.AssetId).toEqual(expect.any(String))
    expect(tile.Title).toEqual(expect.any(String))
    expect(tile.LinearSchedule).toHaveProperty('Now')
    expect(tile.LinearSchedule).toHaveProperty('Next')
    expect(Array.isArray(tile.LinearSchedule.Later)).toBe(true)
  }
})

describe('captured schedules', () => {
  it.each(tiles)('can parse complete schedule for $Title', tile => {
    const inputChannel = { site_id: tile.AssetId, lang: 'en' }
    const results = parser({ content, channel: inputChannel, date })
    const expected = sourceSlots(tile)

    expect(expected.size).toBeGreaterThan(0)
    expect(results).toHaveLength(expected.size)

    const starts = results.map(programme => programme.start)
    expect(starts).toEqual([...starts].sort())
    const actualKeys = results.map(programme => programme.start + ':' + programme.stop)
    expect(new Set(actualKeys).size).toBe(results.length)
    expect(new Set(actualKeys)).toEqual(new Set(expected.keys()))

    for (const programme of results) {
      const entry = expected.get(programme.start + ':' + programme.stop)
      const title = text(entry.Title) || text(entry.EpisodeTitle)
      const episodeTitle = text(entry.EpisodeTitle)
      expect(programme.title).toBe(title)
      expect(programme.subTitle).toBe(episodeTitle && episodeTitle !== title ? episodeTitle : undefined)
      expect(programme.description).toBe(text(entry.Description) || undefined)

      const categories = (Array.isArray(entry.Genre) ? entry.Genre : [])
        .map(genre => text(genre && genre.name))
        .concat(text(entry.ProgramType), entry.IsLive === true ? 'Live' : '')
        .filter(Boolean)
      expect(new Set(programme.categories || [])).toEqual(new Set(categories))
      const rating = text(entry.TvRating)
      expect(programme.rating).toEqual(rating && rating !== 'NC' ? { value: rating } : undefined)

      const poster = expectedImage(entry.Image)
      const backdrop = expectedImage(entry.BackgroundImage)
      expect(programme.icon).toBe(backdrop || poster || undefined)
      const artwork = [
        poster && { type: 'poster', orient: 'P', value: poster },
        backdrop && { type: 'backdrop', orient: 'L', value: backdrop }
      ].filter(Boolean)
      expect(programme.images).toEqual(artwork.length ? artwork : undefined)

      const id = entry.AdditionalMetadata?.tmsId
      const isGracenote = typeof id === 'string' && /^(EP|SH|MV|SP)[0-9]{12}$/.test(id)
      expect(programme.episodeNum).toEqual(isGracenote
        ? { system: 'dd_progid', value: id.slice(0, -4) + '.' + id.slice(-4) }
        : undefined)
    }
  })
})

it('does not discard programmes outside the requested queue date', () => {
  const original = parser({ content, channel, date })
  expect(original.length).toBeGreaterThan(0)
  expect(new Set(original.map(programme => programme.start.slice(0, 10))).size).toBeGreaterThan(1)
  expect(parser({ content, channel, date: date.add(14, 'day') })).toEqual(original)
})

it('can handle empty, malformed and unmatched guides', () => {
  expect(parser({ content: '', channel, date })).toEqual([])
  expect(parser({ content: '{bad json', channel, date })).toEqual([])
  expect(parser({ content: '{}', channel, date })).toEqual([])
  expect(parser({ content, channel: { site_id: 'unknown' }, date })).toEqual([])
})

it('handles missing title, live status, duplicate slots and invalid timestamps', () => {
  const now = {
    Title: '',
    EpisodeTitle: 'Example event',
    Description: 'Example description',
    Start: '2027-01-02T01:00:00Z',
    End: '2027-01-02T02:00:00Z',
    Genre: [{ name: 'Sport' }, { name: 'Sport' }],
    IsLive: true,
    TvRating: 'NC'
  }
  const next = {
    Title: 'Example replay',
    Start: '2027-01-02T02:00:00Z',
    End: '2027-01-02T03:00:00Z',
    TvRating: 'PG'
  }
  const synthetic = JSON.stringify({
    Tiles: [{
      AssetId: channel.site_id,
      LinearSchedule: {
        Now: next,
        Next: now,
        Later: [
          now, next, null,
          { ...now, Title: '', EpisodeTitle: '' },
          { ...now, Start: 'invalid' },
          { ...now, End: now.Start },
          { ...now, End: '2027-01-02T00:00:00Z' }
        ]
      }
    }]
  })
  const results = parser({ content: synthetic, channel, date })
  expect(results).toEqual([
    {
      title: 'Example event',
      description: 'Example description',
      start: '2027-01-02T01:00:00.000Z',
      stop: '2027-01-02T02:00:00.000Z',
      categories: ['Sport', 'Live']
    },
    {
      title: 'Example replay',
      start: '2027-01-02T02:00:00.000Z',
      stop: '2027-01-02T03:00:00.000Z',
      rating: { value: 'PG' }
    }
  ])
})

it('can parse an overnight programme with explicit timezone offsets', () => {
  const synthetic = JSON.stringify({
    Tiles: [{
      AssetId: channel.site_id,
      LinearSchedule: {
        Now: {
          Title: 'Overnight event',
          Start: '2027-01-02T23:30:00+11:00',
          End: '2027-01-03T01:00:00+11:00'
        }
      }
    }]
  })
  expect(parser({ content: synthetic, channel, date })[0]).toMatchObject({
    start: '2027-01-02T12:30:00.000Z',
    stop: '2027-01-02T14:00:00.000Z'
  })
})

it('retains raw colons in full-size artwork URLs and maps only conventional Gracenote IDs', () => {
  const base = {
    Title: 'Sports event',
    Start: '2027-01-02T01:00:00Z',
    End: '2027-01-02T02:00:00Z',
    Image: { Id: 'event_2027-01-02T01:00:00Z_poster', ImageMimeType: 'jpg' },
    AdditionalMetadata: { tmsId: 'EP031720961098' }
  }
  const synthetic = JSON.stringify({
    Tiles: [{
      AssetId: channel.site_id,
      LinearSchedule: {
        Now: base,
        Next: {
          ...base,
          Start: base.End,
          End: '2027-01-02T03:00:00Z',
          Image: null,
          BackgroundImage: { Id: 'landscape', ImageMimeType: 'png' },
          AdditionalMetadata: { tmsId: 'BE1184928167' }
        }
      }
    }]
  })
  const [first, second] = parser({ content: synthetic, channel, date })
  const poster = 'https://image.discovery.indazn.com/jp/v3/linear-channel/none/event_2027-01-02T01:00:00Z_poster/contain/center/center/none/100/0/0/jpg/image?brand=kayo'
  expect(first.icon).toBe(poster)
  expect(first.images).toEqual([{ type: 'poster', orient: 'P', value: poster }])
  expect(first.episodeNum).toEqual({ system: 'dd_progid', value: 'EP03172096.1098' })
  expect(second.icon).toBeUndefined()
  expect(second.images).toEqual([{
    type: 'backdrop',
    orient: 'L',
    value: 'https://image.discovery.indazn.com/jp/v3/linear-channel/none/landscape/contain/center/center/none/100/0/0/png/image?brand=kayo'
  }])
  expect(second.episodeNum).toBeUndefined()
})

describe('channel discovery', () => {
  afterEach(() => jest.restoreAllMocks())

  it('can discover source channels from the capture without network access', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => response
    })
    const results = await channels({})
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(endpoint)
    expect(results).toHaveLength(tiles.length)
    expect(results).toEqual(expect.arrayContaining(tiles.map(tile => ({
      lang: 'en',
      name: tile.Title.trim(),
      site_id: tile.AssetId,
      logo: expectedImage(tile.LogoImage)
    }))))
  })

  it('rejects unsuccessful HTTP responses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 503 })
    await expect(channels({})).rejects.toThrow('Kayo schedule HTTP 503')
  })
})
