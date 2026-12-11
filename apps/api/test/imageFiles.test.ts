import { describe, expect, it } from 'vitest'

import { detectImageType, InvalidImageError, stripImageMetadata } from '../src/domain/imageFiles.js'
import { makeJpeg, makePng, makeWebp, SECRET_METADATA } from './imageFixtures.js'

const text = (buf: Uint8Array) => Buffer.from(buf).toString('latin1')

describe('detectImageType', () => {
  it('reconhece JPEG, PNG e WebP pelos bytes', () => {
    expect(detectImageType(makeJpeg())).toBe('image/jpeg')
    expect(detectImageType(makePng())).toBe('image/png')
    expect(detectImageType(makeWebp())).toBe('image/webp')
  })

  it.each([
    ['GIF', Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1')],
    ['texto', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['PDF', Buffer.from('%PDF-1.7\n')],
    ['vazio', Buffer.alloc(0)],
    ['RIFF que não é WebP', Buffer.from('RIFF\x04\x00\x00\x00WAVE', 'latin1')],
  ])('recusa %s', (_label, buf) => {
    expect(detectImageType(buf)).toBeNull()
  })
})

describe('stripImageMetadata', () => {
  it('JPEG: remove EXIF e comentário, mantém JFIF e os dados da imagem', () => {
    const out = stripImageMetadata(makeJpeg(), 'image/jpeg')

    expect(text(out)).not.toContain('GPS')
    expect(text(out)).toContain('JFIF')
    expect([...out.subarray(0, 2)]).toEqual([0xff, 0xd8])
    expect([...out.subarray(-5)]).toEqual([0x12, 0x34, 0x56, 0xff, 0xd9])
  })

  it('PNG: remove tEXt e eXIf, mantém IHDR, IDAT e IEND', () => {
    const out = stripImageMetadata(makePng(), 'image/png')

    expect(text(out)).not.toContain('GPS')
    expect(Buffer.from(out).equals(makePng(false))).toBe(true)
  })

  it('WebP: remove EXIF e XMP, zera as flags e corrige o tamanho do RIFF', () => {
    const out = stripImageMetadata(makeWebp(), 'image/webp')
    const view = new DataView(out.buffer, out.byteOffset, out.byteLength)

    expect(text(out)).not.toContain('GPS')
    expect(text(out)).toContain('VP8L')
    expect(view.getUint32(4, true)).toBe(out.length - 8)
    expect((out[20] ?? 0) & 0x0c).toBe(0) // flags do VP8X (offset 12 + 8)
  })

  it.each([
    ['JPEG sem início dos dados (SOS)', makeJpeg().subarray(0, 30), 'image/jpeg'],
    ['PNG sem IEND', makePng().subarray(0, -12), 'image/png'],
    ['WebP com tamanho de bloco maior que o arquivo', Buffer.concat([makeWebp().subarray(0, 16), Buffer.from([0xff, 0xff, 0, 0])]), 'image/webp'],
  ] as const)('recusa arquivo corrompido: %s', (_label, buf, type) => {
    expect(() => stripImageMetadata(buf, type)).toThrow(InvalidImageError)
  })

  it('o arquivo original não é alterado', () => {
    const original = makeWebp()
    const copy = Buffer.from(original)
    stripImageMetadata(original, 'image/webp')
    expect(original.equals(copy)).toBe(true)
    expect(text(original)).toContain(SECRET_METADATA)
  })
})
