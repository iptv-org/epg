module.exports = {
  site: 'andorradifusio.ad',
  days: 2,
  url() {
    return 'https://www.rtva.ad/programacio'
  },
  parser({ content, channel, date }) {
    const items = parseItems(content, channel, date)

    return items.map(item => ({
      title: item.title.trim(),
      start: parseDateTime(item.start_date_time),
      stop: parseDateTime(item.end_date_time)
    }))
  }
}

function parseDateTime(value) {
  return new Date(value.replace(' ', 'T').replace(' +0000 UTC', 'Z'))
}

function parseLocalDate(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(parseDateTime(value))

  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function parseItems(content, channel, date) {
  const match = content.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  )
  if (!match) return []

  let nextData
  try {
    nextData = JSON.parse(match[1])
  } catch {
    return []
  }

  const components = nextData.props?.pageProps?.page?.body || []
  const schedule = components.find(component => component.name === 'ShowScheduleRepresentation')
  if (!schedule || !Array.isArray(schedule.body)) return []

  const siteId = channel.site_id.toLowerCase()
  const targetDate = date.format('YYYY-MM-DD')

  return schedule.body
    .filter(item => {
      return (
        item.content_shorttitle?.toLowerCase() === siteId &&
        parseLocalDate(item.start_date_time) === targetDate
      )
    })
    .sort((a, b) => {
      return parseDateTime(a.start_date_time) - parseDateTime(b.start_date_time)
    })
}
