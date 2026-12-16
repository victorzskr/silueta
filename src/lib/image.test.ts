import { describe, expect, it } from 'vitest'
import { applyMask, blurDownscaleFactor, coverRect, fitWithin, gradientLine, outputName } from './image'

describe('fitWithin', () => {
  it('leaves small images untouched', () => {
    expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(2560, 100, 2560)).toEqual({ width: 2560, height: 100 })
  })
  it('scales landscape images by the width', () => {
    expect(fitWithin(5120, 2560, 2560)).toEqual({ width: 2560, height: 1280 })
  })
  it('scales portrait images by the height', () => {
    expect(fitWithin(3000, 6000, 1000)).toEqual({ width: 500, height: 1000 })
  })
  it('keeps the aspect ratio with rounding and never returns 0', () => {
    expect(fitWithin(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 })
    expect(fitWithin(10000, 1, 100)).toEqual({ width: 100, height: 1 })
  })
  it('handles degenerate input', () => {
    expect(fitWithin(0, 100, 50)).toEqual({ width: 0, height: 0 })
    expect(fitWithin(100, 100, 0)).toEqual({ width: 100, height: 100 })
  })
})

describe('applyMask', () => {
  it('writes the mask into the alpha channel without touching RGB', () => {
    const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255])
    const mask = new Uint8ClampedArray([0, 128, 255])
    const out = applyMask(rgba, mask)
    expect(out).toBe(rgba)
    expect(Array.from(rgba)).toEqual([10, 20, 30, 0, 40, 50, 60, 128, 70, 80, 90, 255])
  })
  it('multiplies with existing alpha', () => {
    const rgba = new Uint8ClampedArray([1, 2, 3, 100, 1, 2, 3, 0])
    applyMask(rgba, new Uint8ClampedArray([255, 255]))
    expect(Array.from(rgba)).toEqual([1, 2, 3, 100, 1, 2, 3, 0])
    const half = new Uint8ClampedArray([1, 2, 3, 200])
    applyMask(half, new Uint8ClampedArray([128]))
    expect(half[3]).toBe(Math.round((200 * 128) / 255))
  })
  it('throws when sizes do not match', () => {
    expect(() => applyMask(new Uint8ClampedArray(8), new Uint8ClampedArray(3))).toThrow()
    expect(() => applyMask(new Uint8ClampedArray(7), new Uint8ClampedArray(1))).toThrow()
  })
})

describe('outputName', () => {
  it('replaces the extension and adds the suffix', () => {
    expect(outputName('foto.jpg', 'image/png')).toBe('foto-silueta.png')
    expect(outputName('foto.PNG', 'image/webp')).toBe('foto-silueta.webp')
    expect(outputName('foto.png', 'image/jpeg')).toBe('foto-silueta.jpg')
  })
  it('keeps dots inside the name and handles missing extensions', () => {
    expect(outputName('mi.foto.v2.jpeg', 'image/png')).toBe('mi.foto.v2-silueta.png')
    expect(outputName('sin-extension', 'image/png')).toBe('sin-extension-silueta.png')
  })
  it('strips folders and illegal characters', () => {
    expect(outputName('C:\\fotos\\verano.jpg', 'image/png')).toBe('verano-silueta.png')
    expect(outputName('a/b/c.webp', 'image/png')).toBe('c-silueta.png')
    expect(outputName('qué?*.jpg', 'image/png')).toBe('qué__-silueta.png')
  })
  it('falls back to a default name and avoids doubling the suffix', () => {
    expect(outputName('', 'image/png')).toBe('imagen-silueta.png')
    expect(outputName('.jpg', 'image/png')).toBe('jpg-silueta.png')
    expect(outputName('foto-silueta.png', 'image/png')).toBe('foto-silueta.png')
  })
})

describe('gradientLine', () => {
  const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)
  it('0deg goes bottom → top', () => {
    const l = gradientLine(200, 100, 0)
    near(l.x0, 100); near(l.y0, 100); near(l.x1, 100); near(l.y1, 0)
  })
  it('90deg goes left → right', () => {
    const l = gradientLine(200, 100, 90)
    near(l.x0, 0); near(l.y0, 50); near(l.x1, 200); near(l.y1, 50)
  })
  it('180deg goes top → bottom and 135deg covers the corners', () => {
    const d = gradientLine(200, 100, 180)
    near(d.y0, 0); near(d.y1, 100)
    const l = gradientLine(200, 100, 135)
    // Corner-to-corner coverage: length = w·sin + h·cos
    const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0)
    near(len, (200 + 100) * Math.SQRT1_2)
  })
})

describe('coverRect', () => {
  it('covers a wider box by scaling to the width and cropping vertically', () => {
    expect(coverRect(100, 100, 200, 100)).toEqual({ x: 0, y: -50, w: 200, h: 200 })
  })
  it('covers a taller box by scaling to the height', () => {
    expect(coverRect(200, 100, 100, 100)).toEqual({ x: -50, y: 0, w: 200, h: 100 })
  })
})

describe('blurDownscaleFactor', () => {
  it('is at least 1 and grows with the radius', () => {
    expect(blurDownscaleFactor(0)).toBe(1)
    expect(blurDownscaleFactor(10)).toBeGreaterThan(blurDownscaleFactor(5))
  })
})
