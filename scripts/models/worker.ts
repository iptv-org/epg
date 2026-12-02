import relativeTime from 'dayjs/plugin/relativeTime'
import { Collection } from '@freearhey/core'
import * as epgGrabber from 'epg-grabber'
import { Channel } from './channel'
import utc from 'dayjs/plugin/utc'
import dayjs from 'dayjs'

dayjs.extend(relativeTime)
dayjs.extend(utc)

export interface WorkerGuideSource {
  host: string
  format: string
  url: string
}

export interface WorkerData {
  host: string
  channelsPath?: string
  channels?: epgGrabber.Types.ChannelData[]
  guideXmlPath?: string
  guideGzipPath?: string
  guideJsonPath?: string
  status?: string
  lastUpdated?: string
}

export class Worker {
  host: string
  channelsPath?: string
  channels?: Collection<Channel>
  guideXmlPath?: string
  guideGzipPath?: string
  guideJsonPath?: string
  status?: string
  lastUpdated?: string

  constructor(data: WorkerData) {
    this.host = data.host.trim()
    this.update(data)
  }

  update(data: Partial<WorkerData>): this {
    if (data.host) this.host = data.host.trim()
    if (data.channelsPath) this.channelsPath = data.channelsPath
    if (data.guideXmlPath) this.guideXmlPath = data.guideXmlPath
    if (data.guideGzipPath) this.guideGzipPath = data.guideGzipPath
    if (data.guideJsonPath) this.guideJsonPath = data.guideJsonPath
    if (data.status) this.status = data.status
    if (data.lastUpdated) this.lastUpdated = data.lastUpdated

    if (data.channels) {
      const channelInstances = data.channels.map(c => new Channel(c))
      this.channels = new Collection(channelInstances)
    }

    return this
  }

  setChannelsPath(path: string): this {
    this.channelsPath = path
    return this
  }

  setGuideXmlPath(path: string): this {
    this.guideXmlPath = path
    return this
  }

  setGuideGzipPath(path: string): this {
    this.guideGzipPath = path
    return this
  }

  setGuideJsonPath(path: string): this {
    this.guideJsonPath = path
    return this
  }

  setStatus(status: string): this {
    this.status = status
    return this
  }

  getBaseUrl(): string {
    const raw = /^[a-z][a-z\d+\-.]*:\/\//i.test(this.host)
      ? this.host
      : `https://${this.host}`

    const parsed = new URL(raw)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Invalid protocol "${parsed.protocol}" for worker host "${this.host}"`)
    }

    return parsed.href.endsWith('/') ? parsed.href : `${parsed.href}/`
  }

  private resolveUrl(path: string): string {
    return new URL(path.replace(/^\/+/, ''), this.getBaseUrl()).href
  }

  getConfigUrl(): string {
    return this.resolveUrl('worker.json')
  }

  getChannelsUrl(): string {
    if (!this.channelsPath) return ''
    return this.resolveUrl(this.channelsPath)
  }

  getGuideXmlUrl(): string {
    if (!this.guideXmlPath) return ''
    return this.resolveUrl(this.guideXmlPath)
  }

  getGuideGzipUrl(): string {
    if (!this.guideGzipPath) return ''
    return this.resolveUrl(this.guideGzipPath)
  }

  getGuideJsonUrl(): string {
    if (!this.guideJsonPath) return ''
    return this.resolveUrl(this.guideJsonPath)
  }

  getStatusEmoji(): string {
    if (!this.status) return '⚪'
    if (this.status === 'OK') return '🟢'
    return '🔴'
  }

  getChannelsCount(): number {
    if (!this.channels) return 0
    return this.channels.count()
  }

  getLastUpdated(): string {
    if (!this.lastUpdated) return '-'
    const now = dayjs.utc(process.env.CURR_DATE || new Date().toISOString())
    return dayjs.utc(this.lastUpdated).from(now)
  }

  getGuideSources(): WorkerGuideSource[] {
    const sources: WorkerGuideSource[] = []

    if (this.guideXmlPath) {
      sources.push({
        host: this.host,
        url: this.getGuideXmlUrl(),
        format: 'XML'
      })
    }

    if (this.guideGzipPath) {
      sources.push({
        host: this.host,
        url: this.getGuideGzipUrl(),
        format: 'GZIP'
      })
    }

    if (this.guideJsonPath) {
      sources.push({
        host: this.host,
        url: this.getGuideJsonUrl(),
        format: 'JSON'
      })
    }

    return sources
  }

  toJSON(): WorkerData {
    return {
      host: this.host,
      channelsPath: this.channelsPath,
      channels: this.channels ? this.channels.map(c => c.toObject()).all() : [],
      guideXmlPath: this.guideXmlPath,
      guideGzipPath: this.guideGzipPath,
      guideJsonPath: this.guideJsonPath,
      status: this.status,
      lastUpdated: this.lastUpdated
    }
  }
}
