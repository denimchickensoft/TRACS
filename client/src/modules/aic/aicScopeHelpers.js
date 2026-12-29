// Pure AIC picture/readout helpers (no React, no store access).
import { isOnGround } from '../../utils/visibleUnits.js'
import { gridBearingRangeNm, toMagneticFromTrue } from '../../utils/bearing.js'
import { distFromNm, formatAltThousands } from '../../utils/units.js'
import { canvasToLatLng, latLngToCanvas, rangeToPixelsPerNm } from '../../utils/projection.js'
import { computeMagvar } from '../../utils/magvar.js'

export function zoomAtCursor(view, x, y, rangeNm, missionDate) {
  const { width, height } = view
  if (rangeNm === view.rangeNm || (x === width / 2 && y === height / 2)) return { rangeNm }

  const anchor = canvasToLatLng(x, y, view)
  const next = { ...view, rangeNm, pixelsPerNm: rangeToPixelsPerNm(rangeNm, width, height) }
  // Moving the centre also rotates the display. Correct the residual pixel
  // offset at the new rotation instead of letting it accumulate across ticks.
  for (let i = 0; i < 4; i++) {
    const p = latLngToCanvas(anchor.lat, anchor.lng, next)
    if (Math.hypot(p.x - x, p.y - y) < 0.001) break
    const center = canvasToLatLng(width / 2 + p.x - x, height / 2 + p.y - y, next)
    next.centerLat = center.lat
    next.centerLng = center.lng
    next.declinationDeg = computeMagvar(center.lat, center.lng, missionDate)
  }
  return { rangeNm, centerLat: next.centerLat, centerLng: next.centerLng, centerOverridden: true }
}

export const CARDINAL_ABBR = {
  NORTH: 'N', NORTHEAST: 'NE', EAST: 'E', SOUTHEAST: 'SE',
  SOUTH: 'S', SOUTHWEST: 'SW', WEST: 'W', NORTHWEST: 'NW',
}

// Abbreviates cardinal directions and LEAD/TRAIL in a group's display name.
// The formation amplifier line (e.g. "ECHELON WEST") is rendered separately
// from picture.amplifiers and is NOT run through this — it stays full-word.
const NAME_ABBR = { ...CARDINAL_ABBR, LEAD: 'L', TRAIL: 'T' }
export function abbrGroupName(name) {
  return name.replace(' GROUP', '').split(' ').map(w => NAME_ABBR[w] ?? w).join(' ')
}


// Whole display units (NM or km), e.g. "12 WIDE 8 DEEP".
export function formatPictureDimensions(dimensions, sys) {
  return dimensions.map(d => `${Math.round(distFromNm(d.nm, sys))}${d.word ? ` ${d.word}` : ''}`).join(' ')
}

export function picFillIns(g, sys) {
  const parts = []
  if (g.isStack) parts.push(`STACK ${formatAltThousands(g.stackHighM, sys).toUpperCase()}/${formatAltThousands(g.stackLowM, sys).toUpperCase()}`)
  if (g.isHigh) parts.push('HIGH')
  if (g.isVeryFast) parts.push('VERY FAST')
  else if (g.isFast) parts.push('FAST')
  if (g.openingClosing) parts.push(g.openingClosing)
  return parts.join('  ')
}


// GM/Admin (`allSides`) aren't tied to a side and see every aircraft, the
// same as STARS's getVisibleUnits and ABM — no fog of war.
export function getAicVisibleUnits(units, myCoalitionNum, rwrEverDetected, { allSides = false } = {}) {
  const result      = {}
  const detectedIds = new Set()

  for (const unit of Object.values(units)) {
    if (!unit.contacts) continue
    for (const c of unit.contacts) {
      if ((c.detectionMethod & 4) || (c.detectionMethod & 32)) detectedIds.add(String(c.ID))
      if (c.detectionMethod & 16) rwrEverDetected?.add(String(c.ID))
    }
  }

  for (const [id, unit] of Object.entries(units)) {
    if (!unit.position) continue
    if (unit.alive === false) continue
    if (unit.category !== 'Aircraft' && unit.category !== 'Helicopter') continue
    if (isOnGround(unit)) continue
    const c = unit.coalition
    if (allSides || c === myCoalitionNum || c === 0 || detectedIds.has(id)) result[id] = unit
  }

  return result
}

export function subcardinal(deg) {
  const dirs = ['N','NE','E','SE','S','SW','W','NW']
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8]
}

// `range` is whole display units (NM or km, per `sys`).
export function bearingRangeFromBullseye(lat, lng, bsLat, bsLng, declinationDeg, theatre, sys) {
  const { gridBearingDeg, rangeNm } = gridBearingRangeNm(bsLat, bsLng, lat, lng, theatre)
  const magBrg = toMagneticFromTrue(gridBearingDeg, declinationDeg)
  return { brg: Math.round(magBrg) || 360, range: Math.round(distFromNm(rangeNm, sys)) }
}
