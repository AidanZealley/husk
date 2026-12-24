// Turns frames into an MP4 that phones play: H.264 from the browser's own encoder, in the plainest file that holds it. Runs in the page.
const bytes = (...parts) => {
  const flat = parts.map((p) => (typeof p === 'string' ? new TextEncoder().encode(p) : typeof p === 'number' ? new Uint8Array([p >>> 24, p >>> 16, p >>> 8, p]) : p))
  const out = new Uint8Array(flat.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of flat) { out.set(p, at); at += p.length }
  return out
}
const box = (type, ...parts) => { const body = bytes(...parts); return bytes(body.length + 8, type, body) }
const zero = (n) => new Uint8Array(n)
const half = (...n) => new Uint8Array(n.flatMap((v) => [v >> 8, v & 255]))
const UNIT = bytes(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)

export class Film {
  constructor(width, height, fps, bitrate = 12e6) {
    Object.assign(this, { width, height, fps, frames: [], n: 0 })
    this.encoder = new VideoEncoder({ output: (c, meta) => this.take(c, meta), error: (e) => console.error(e.message) })
    // Constrained to what every phone decodes. `avc` keeps the parameter sets out of the frames, as the file wants them.
    this.encoder.configure({ codec: 'avc1.64002a', width, height, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' })
  }
  take(chunk, meta) {
    if (meta?.decoderConfig?.description) this.setup = new Uint8Array(meta.decoderConfig.description.slice(0))
    const data = new Uint8Array(chunk.byteLength)
    chunk.copyTo(data)
    this.frames.push({ data, key: chunk.type === 'key', at: chunk.timestamp })
  }
  async add(canvas) {
    const frame = new VideoFrame(canvas, { timestamp: Math.round((this.n * 1e6) / this.fps), alpha: 'discard' })
    this.encoder.encode(frame, { keyFrame: this.n++ % this.fps === 0 })
    frame.close()
    while (this.encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 2))
  }
  async done() {
    await this.encoder.flush()
    this.encoder.close()
    const { frames, width, height, fps, setup } = this
    if (frames.some((f, i) => i && f.at < frames[i - 1].at)) throw new Error('Frames came out of order, which this file cannot say')
    const long = frames.length
    const head = box('ftyp', 'isom', 512, 'isomiso2avc1mp41')
    const moov = (offset) => {
      const avc1 = box('avc1', zero(6), half(1), zero(16), half(width, height), 0x480000, 0x480000, 0, half(1), zero(32), half(24, 0xffff), box('avcC', setup))
      const stbl = box('stbl',
        box('stsd', 0, 1, avc1), box('stts', 0, 1, long, 1), box('stss', 0, frames.filter((f) => f.key).length, ...frames.flatMap((f, i) => (f.key ? [i + 1] : []))),
        box('stsc', 0, 1, 1, long, 1), box('stsz', 0, 0, long, ...frames.map((f) => f.data.length)), box('stco', 0, 1, offset))
      const minf = box('minf', box('vmhd', 1, zero(8)), box('dinf', box('dref', 0, 1, box('url ', 1))), stbl)
      const mdia = box('mdia', box('mdhd', 0, 0, 0, fps, long, half(0x55c4, 0)), box('hdlr', 0, 0, 'vide', zero(12), 'video\0'), minf)
      const trak = box('trak', box('tkhd', 3, 0, 0, 1, 0, long, zero(8), zero(8), UNIT, width * 65536, height * 65536), mdia)
      return box('moov', box('mvhd', 0, 0, 0, fps, long, 0x10000, half(0x100, 0), zero(8), UNIT, zero(24), 2), trak)
    }
    // Its size does not depend on the offset inside it, so measure it once and write it again.
    const offset = head.length + moov(0).length + 8
    const file = bytes(head, moov(offset), box('mdat', ...frames.map((f) => f.data)))
    let text = ''
    for (let i = 0; i < file.length; i += 0x8000) text += String.fromCharCode(...file.subarray(i, i + 0x8000))
    return 'data:video/mp4;base64,' + btoa(text)
  }
}
