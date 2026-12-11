import { crc32, deflateSync } from 'node:zlib'

// Arquivos de imagem mínimos para os testes, com metadados "GPS" embutidos
// para conferir que a API os remove.

export const SECRET_METADATA = 'GPS -23.5505,-46.6333'

const bytes = (text: string) => Buffer.from(text, 'latin1')

function u16be(n: number) {
  const b = Buffer.alloc(2)
  b.writeUInt16BE(n)
  return b
}

function jpegSegment(marker: number, payload: Buffer) {
  return Buffer.concat([Buffer.from([0xff, marker]), u16be(payload.length + 2), payload])
}

export function makeJpeg(): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jpegSegment(0xe0, Buffer.concat([bytes('JFIF\0'), Buffer.from([1, 1, 0, 0, 1, 0, 1, 0, 0])])),
    jpegSegment(0xe1, bytes(`Exif\0\0${SECRET_METADATA}`)),
    jpegSegment(0xfe, bytes(`comentario ${SECRET_METADATA}`)),
    jpegSegment(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])),
    Buffer.from([0x12, 0x34, 0x56, 0xff, 0xd9]),
  ])
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([bytes(type), data])))
  return Buffer.concat([length, bytes(type), data, crc])
}

/** PNG válido de 2x2 pixels (decodificável por navegadores), com tEXt e eXIf. */
export function makePng(withMetadata = true): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(2, 0)
  header.writeUInt32BE(2, 4)
  header[8] = 8 // 8 bits por canal
  header[9] = 2 // RGB
  const row = [0, 0x2e, 0x7d, 0x32, 0xf4, 0xc4, 0x30] // filtro + 2 pixels
  const pixels = deflateSync(Buffer.from([...row, ...row]))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    ...(withMetadata
      ? [pngChunk('tEXt', bytes(`Comment\0${SECRET_METADATA}`)), pngChunk('eXIf', bytes(SECRET_METADATA))]
      : []),
    pngChunk('IDAT', pixels),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function riffChunk(type: string, data: Buffer) {
  const size = Buffer.alloc(4)
  size.writeUInt32LE(data.length)
  return Buffer.concat([bytes(type), size, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)])
}

export function makeWebp(): Buffer {
  const vp8x = Buffer.alloc(10)
  vp8x[0] = 0x08 | 0x04 // flags EXIF e XMP ligadas
  const body = Buffer.concat([
    bytes('WEBP'),
    riffChunk('VP8X', vp8x),
    riffChunk('VP8L', Buffer.from([0x2f, 0, 0, 0, 0])),
    riffChunk('EXIF', bytes(SECRET_METADATA)), // tamanho ímpar: testa o preenchimento
    riffChunk('XMP ', bytes(`<x>${SECRET_METADATA}</x>`)),
  ])
  const size = Buffer.alloc(4)
  size.writeUInt32LE(body.length)
  return Buffer.concat([bytes('RIFF'), size, body])
}
