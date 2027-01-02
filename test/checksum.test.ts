import { isValidChecksum } from '../src/utilities/checksum'
import * as Jimp from 'jimp'
import javascriptBarcodeReader from '../src/index'
import * as path from 'path'

// Bar and space widths of the UPC-E symbol 04252614 (UPC-A 042100005264).
const UPC_E_04252614 = [
  1, 1, 1, 2, 3, 1, 1, 2, 1, 2, 2, 1, 3, 2, 1, 2, 2, 1, 2, 1, 1, 1, 4, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1,
]

function imageFromWidths(widths: number[]) {
  const quietZone = new Array(20).fill(255)
  const row = [
    ...quietZone,
    ...widths.flatMap((width, i) => new Array(width * 2).fill(i % 2 === 0 ? 0 : 255)),
    ...quietZone,
  ]
  const height = 20
  const pixels = row.flatMap((value) => [value, value, value, 255])
  const data = Uint8ClampedArray.from(new Array(height).fill(pixels).flat())
  return { data, width: row.length, height }
}

describe('checksum validation', () => {
  test('valid EAN-13 check digit', () => {
    expect(isValidChecksum('5901234123457', 'ean-13')).toBe(true)
  })

  test('invalid EAN-13 check digit', () => {
    expect(isValidChecksum('5901234123450', 'ean-13')).toBe(false)
  })

  test('valid EAN-8 check digit', () => {
    expect(isValidChecksum('73127727', 'ean-8')).toBe(true)
  })

  test('invalid EAN-8 check digit', () => {
    expect(isValidChecksum('73127720', 'ean-8')).toBe(false)
  })

  test('valid UPC-A check digit', () => {
    expect(isValidChecksum('012345678905', 'upc-a')).toBe(true)
  })

  test('invalid UPC-A check digit', () => {
    expect(isValidChecksum('012345678900', 'upc-a')).toBe(false)
  })

  test('valid UPC-E check digit via expansion', () => {
    expect(isValidChecksum('12345670', 'upc-e')).toBe(true)
  })

  test('invalid UPC-E check digit via expansion', () => {
    expect(isValidChecksum('12345671', 'upc-e')).toBe(false)
  })

  test('non-numeric value is invalid', () => {
    expect(isValidChecksum('ABC', 'ean-13')).toBe(false)
  })

  test('wrong length is invalid', () => {
    expect(isValidChecksum('590123412345', 'ean-13')).toBe(false)
  })

  test('validateChecksum: true on ean-13.jpg returns 5901234123457', async () => {
    const imagePath = path.resolve('./test/sample-images/ean-13.jpg')
    const image = await Jimp.read(imagePath)
    const { data, width, height } = image.bitmap
    const result = await javascriptBarcodeReader({
      image: { data: Uint8ClampedArray.from(data), width, height },
      barcode: 'ean-13',
      options: { validateChecksum: true },
    })
    expect(result).toBe('5901234123457')
  })

  test('validateChecksum: true on a Jimp image returns the same as omitted', async () => {
    const imagePath = path.resolve('./test/sample-images/ean-13.jpg')
    const image = await Jimp.read(imagePath)
    const { data, width, height } = image.bitmap
    const imgData = { data: Uint8ClampedArray.from(data), width, height }
    const withChecksum = await javascriptBarcodeReader({
      image: imgData,
      barcode: 'ean-13',
      options: { validateChecksum: true },
    })
    const without = await javascriptBarcodeReader({
      image: imgData,
      barcode: 'ean-13',
    })
    expect(withChecksum).toBe(without)
    expect(withChecksum).toBe('5901234123457')
  })

  test('validateChecksum: true accepts a valid UPC-E check digit', async () => {
    const result = await javascriptBarcodeReader({
      image: imageFromWidths(UPC_E_04252614),
      barcode: 'upc-e',
      options: { validateChecksum: true },
    })
    expect(result).toBe('04252614')
  })

  test('validateChecksum: true rejects an invalid UPC-E check digit', async () => {
    const widths = UPC_E_04252614.slice()
    // Replace the last payload digit 1 with 3, which needs check digit 5 instead of 4.
    widths.splice(23, 4, 1, 4, 1, 1)
    const result = await javascriptBarcodeReader({
      image: imageFromWidths(widths),
      barcode: 'upc-e',
      options: { validateChecksum: true },
    })
    expect(result).toBe('')
  })
})
