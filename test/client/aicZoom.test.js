import { describe, test, expect } from 'vitest'
import { zoomAtCursor } from '../../client/src/modules/aic/aicScopeHelpers.js'
import { canvasToLatLng, latLngToCanvas, rangeToPixelsPerNm } from '../../client/src/utils/projection.js'
import { computeMagvar, setProjectionParams } from '../../client/src/utils/magvar.js'
import params from '../../client/public/projection_params.json'

setProjectionParams(params)

const view = {
  width: 800, height: 800, rangeNm: 120, pixelsPerNm: rangeToPixelsPerNm(120, 800, 800),
  centerLat: 42, centerLng: 43, declinationDeg: computeMagvar(42, 43, 2025),
}

describe('AIC cursor zoom', () => {
  test.each(['Caucasus', null])('keeps the same point under the cursor in both directions (%s)', theatre => {
    const original = { ...view, theatre }
    const anchor = canvasToLatLng(675, 180, original)
    for (const rangeNm of [115, 130]) {
      const patch = zoomAtCursor(original, 675, 180, rangeNm, 2025)
      expect(patch).toMatchObject({ rangeNm, centerOverridden: true })
      const point = latLngToCanvas(anchor.lat, anchor.lng, {
        ...original, ...patch, pixelsPerNm: rangeToPixelsPerNm(rangeNm, 800, 800),
        declinationDeg: computeMagvar(patch.centerLat, patch.centerLng, 2025),
      })
      expect(point.x).toBeCloseTo(675, 2)
      expect(point.y).toBeCloseTo(180, 2)
    }
  })

  test('a centred cursor or unchanged range leaves the centre override alone', () => {
    expect(zoomAtCursor(view, 400, 400, 125, 2025)).toEqual({ rangeNm: 125 })
    expect(zoomAtCursor(view, 210, 250, 120, 2025)).toEqual({ rangeNm: 120 })
  })
})
