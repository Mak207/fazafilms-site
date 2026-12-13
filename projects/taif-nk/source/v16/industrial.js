import * as T from 'three'
import {createBroadleafGrove} from './surroundings.js'

// Reusable, reference-inspired process context. This is not a surveyed TAIF layout.
// All opaque geometry is instanced by primitive and material; the hero stays free.
const PI = Math.PI
const UP = new T.Vector3(0, 1, 0)
const V = a => new T.Vector3(...a)

function randomSource(seed = 15) {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let t = state
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

function proceduralTexture(kind, seed = 15, size = 256) {
  const rng = randomSource(seed), pixels = new Uint8ClampedArray(size * size * 4)
  const tileNoise = cells => {
    const values = Array.from({ length: cells * cells }, () => rng() - .5)
    return (x, y) => {
      const u = x * cells / size, v = y * cells / size, ix = Math.floor(u), iy = Math.floor(v)
      const sx = u - ix, sy = v - iy, tx = sx * sx * (3 - 2 * sx), ty = sy * sy * (3 - 2 * sy)
      const at = (a, b) => values[(b % cells) * cells + a % cells]
      const lo = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx
      const hi = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx
      return lo * (1 - ty) + hi * ty
    }
  }
  const broadConcrete = tileNoise(5), fineConcrete = tileNoise(21)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4, n = rng() - .5
      const broad = Math.sin(x * .043 + Math.sin(y * .031) * 2.5) * Math.sin(y * .071)
      let r, g, b
      if (kind === 'metal') {
        r = g = b = 205 + n * 11 + Math.sin(y * 1.7) * 8 + broad * 5
      } else if (kind === 'concrete') {
        // Isotropic low-amplitude mottling: concrete must not resemble brushed metal.
        r = g = b = 232 + n * 6 + broadConcrete(x, y) * 8 + fineConcrete(x, y) * 5
      } else if (kind === 'asphalt') {
        r = g = b = 197 + n * 31 + broad * 5
      } else if (kind === 'grating') {
        const rib = x % 20 < 3 || y % 20 < 2
        r = g = b = rib ? 223 : 132
      } else {
        const patch = broad * 13 + n * 13
        r = 119 + patch; g = 125 + patch; b = 95 + patch * .65
      }
      pixels[i] = Math.max(0, Math.min(255, r))
      pixels[i + 1] = Math.max(0, Math.min(255, g))
      pixels[i + 2] = Math.max(0, Math.min(255, b))
      pixels[i + 3] = 255
    }
  }
  let texture
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const data = ctx.createImageData(size, size)
    data.data.set(pixels); ctx.putImageData(data, 0, 0)
    texture = new T.CanvasTexture(canvas)
  } else {
    // Allows geometry/build verification without a browser or external asset fetch.
    texture = new T.DataTexture(new Uint8Array(pixels), size, size)
  }
  texture.name = `industrial-${kind}-${seed}`
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function industrialMaterials({ seed = 15 } = {}) {
  const metalGrain = proceduralTexture('metal', seed)
  const concreteGrain = proceduralTexture('concrete', seed + 1)
  const asphaltGrain = proceduralTexture('asphalt', seed + 2)
  const soilMap = proceduralTexture('soil', seed + 3)
  const gratingMap = proceduralTexture('grating', seed + 4)
  const concreteMap = concreteGrain.clone(), asphaltMap = asphaltGrain.clone()
  metalGrain.repeat.set(2, 4)
  concreteGrain.repeat.set(5, 5)
  asphaltGrain.repeat.set(18, 12)
  concreteMap.repeat.set(5, 5); concreteMap.colorSpace = T.SRGBColorSpace
  asphaltMap.repeat.set(18, 12); asphaltMap.colorSpace = T.SRGBColorSpace
  concreteMap.needsUpdate = asphaltMap.needsUpdate = true
  soilMap.repeat.set(8, 8); soilMap.colorSpace = T.SRGBColorSpace
  gratingMap.repeat.set(3, 3); gratingMap.colorSpace = T.SRGBColorSpace
  const mat = (name, options) => {
    const m = new T.MeshStandardMaterial(options)
    m.name = `industrial-${name}`
    return m
  }
  return {
    metal: mat('galvanized-metal', { color: 0x88989e, metalness: .91, roughness: .44, roughnessMap: metalGrain }),
    insulation: mat('insulated-cladding', { color: 0xaeb8b9, metalness: .9, roughness: .31, roughnessMap: metalGrain, bumpMap: metalGrain, bumpScale: .003 }),
    steel: mat('painted-structure', { color: 0x4c6369, metalness: .1, roughness: .61 }),
    paint: mat('process-green', { color: 0x236654, metalness: .05, roughness: .48, roughnessMap: metalGrain }),
    safety: mat('safety-ochre', { color: 0xb79b3f, metalness: .05, roughness: .57 }),
    dark: mat('equipment-charcoal', { color: 0x29353b, metalness: .2, roughness: .67 }),
    concrete: mat('concrete', { color: 0xa0a59e, metalness: 0, roughness: .95, map: concreteMap, roughnessMap: concreteGrain, bumpMap: concreteGrain, bumpScale: .014 }),
    asphalt: mat('asphalt', { color: 0x4b5559, metalness: 0, roughness: .99, map: asphaltMap, roughnessMap: asphaltGrain, bumpMap: asphaltGrain, bumpScale: .01 }),
    grating: mat('grating', { color: 0x657578, metalness: .72, roughness: .59, map: gratingMap, side: T.DoubleSide }),
    soil: mat('ground-cover', { color: 0x969b81, metalness: 0, roughness: .98, map: soilMap }),
    leaf: mat('muted-foliage', { color: 0x586c48, metalness: 0, roughness: 1, side: T.DoubleSide }),
    marking: mat('road-marking', { color: 0xbcbeb0, metalness: 0, roughness: .94 })
  }
}

export function createIndustrialSet({ groundY = -4.47, variant = 'column', seed = 15, quality = 'film' } = {}) {
  const group = new T.Group()
  group.name = `Industrial_context_${variant}`
  group.userData.contextualSet = true
  group.userData.layoutNotSurveyed = true
  group.userData.heroClearance = { x: [-4.8, 4.8], z: [-4.5, 5], above: groundY + .24 }
  const film = quality === 'film', rng = randomSource(seed), materials = industrialMaterials({ seed })
  const geometries = {
    box: new T.BoxGeometry(1, 1, 1),
    cylinder: new T.CylinderGeometry(1, 1, 1, film ? 32 : 20),
    openCylinder: new T.CylinderGeometry(1, 1, 1, 32, 1, true),
    sphere: new T.SphereGeometry(1, film ? 24 : 16, film ? 14 : 10),
    ring: new T.TorusGeometry(1, .022, 6, film ? 48 : 32),
    accessRing: new T.TorusGeometry(1, .022, 6, 40, PI * 1.72).rotateZ(PI * .64),
    wheel: new T.TorusGeometry(1, .075, 6, 24),
    elbow: new T.TorusGeometry(1, .25, 8, 12, PI / 2),
    annulus: new T.RingGeometry(.65, 1, 40),
    blade: new T.PlaneGeometry(1, 1).translate(0, .5, 0),
    shrub: new T.IcosahedronGeometry(1, 1)
  }
  const batches = new Map(), dummy = new T.Object3D()
  const counters = { structuralFrames: 0, pipeRuns: 0, apparatus: 0, pumps: 0, fans: 0, stairs: 0, trees: 0 }
  const add = (geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0], shade = 1) => {
    const key = `${geometry}:${material}`
    if (!batches.has(key)) batches.set(key, { geometry, material, transforms: [], shades: [] })
    dummy.position.fromArray(position); dummy.scale.fromArray(scale)
    if (rotation?.isQuaternion) dummy.quaternion.copy(rotation)
    else dummy.rotation.set(...rotation)
    dummy.updateMatrix()
    batches.get(key).transforms.push(dummy.matrix.clone())
    batches.get(key).shades.push(shade)
  }
  const box = (w, h, d, material, x, y, z, rotation = [0, 0, 0]) => add('box', material, [x, y, z], [w, h, d], rotation)
  const cylinder = (r, h, material, x, y, z, rotation = [0, 0, 0]) => add('cylinder', material, [x, y, z], [r, h, r], rotation)
  const sphere = (scale, material, position) => add('sphere', material, position, scale)
  const ring = (r, material, position, rotation = [PI / 2, 0, 0]) => add('ring', material, position, [r, r, r], rotation)
  function member(a, b, width = .12, depth = width, material = 'steel') {
    const av = V(a), bv = V(b), dir = bv.clone().sub(av), length = dir.length()
    if (length < 1e-6) return
    const q = new T.Quaternion().setFromUnitVectors(UP, dir.multiplyScalar(1 / length))
    add('box', material, av.add(bv).multiplyScalar(.5).toArray(), [width, length, depth], q)
  }
  function rod(a, b, r = .04, material = 'metal') {
    const av = V(a), bv = V(b), dir = bv.clone().sub(av), length = dir.length()
    if (length < 1e-6) return
    const q = new T.Quaternion().setFromUnitVectors(UP, dir.multiplyScalar(1 / length))
    add('cylinder', material, av.add(bv).multiplyScalar(.5).toArray(), [r, length, r], q)
  }
  function flange(p, axis, radius, material = 'metal') {
    const q = new T.Quaternion().setFromUnitVectors(UP, V(axis).normalize())
    add('cylinder', material, p, [radius * 1.65, Math.max(.035, radius * .44), radius * 1.65], q)
    if (radius > .12 && film) {
      const tangent = Math.abs(axis[1]) > .8 ? new T.Vector3(1, 0, 0) : UP.clone().cross(V(axis)).normalize()
      const other = V(axis).cross(tangent).normalize()
      for (let n = 0; n < 8; n++) {
        const p2 = V(p).addScaledVector(tangent, Math.cos(n * PI / 4) * radius * 1.35).addScaledVector(other, Math.sin(n * PI / 4) * radius * 1.35)
        add('cylinder', 'dark', p2.toArray(), [radius * .12, Math.max(.05, radius * .6), radius * .12], q)
      }
    }
  }
  // Orthogonal pipe centreline, with a genuine constant-radius elbow at each turn.
  function pipe(points, radius = .075, material = 'metal', joints = true) {
    const p = points.map(V)
    if (p.length < 2) return
    counters.pipeRuns++
    let start = p[0].clone()
    for (let i = 1; i < p.length - 1; i++) {
      const incoming = p[i].clone().sub(p[i - 1]).normalize()
      const outgoing = p[i + 1].clone().sub(p[i]).normalize()
      const angle = incoming.dot(outgoing)
      if (Math.abs(angle) > .001) {
        rod(start.toArray(), p[i].toArray(), radius, material)
        start.copy(p[i]); continue
      }
      const bend = radius * 4
      if (p[i].distanceTo(p[i - 1]) < bend * 1.1 || p[i].distanceTo(p[i + 1]) < bend * 1.1) {
        rod(start.toArray(), p[i].toArray(), radius, material)
        start.copy(p[i]); continue
      }
      const a = p[i].clone().addScaledVector(incoming, -bend)
      const b = p[i].clone().addScaledVector(outgoing, bend)
      rod(start.toArray(), a.toArray(), radius, material)
      const centre = a.clone().addScaledVector(outgoing, bend)
      const basisX = outgoing.clone().negate(), basisY = incoming.clone(), basisZ = basisX.clone().cross(basisY)
      const rotation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(basisX, basisY, basisZ))
      add('elbow', material, centre.toArray(), [bend, bend, bend], rotation)
      if (joints) {
        flange(a.toArray(), incoming.toArray(), radius)
        flange(b.toArray(), outgoing.toArray(), radius)
      }
      start.copy(b)
    }
    rod(start.toArray(), p.at(-1).toArray(), radius, material)
    if (joints) {
      flange(p[0].toArray(), p[1].clone().sub(p[0]).normalize().toArray(), radius)
      flange(p.at(-1).toArray(), p.at(-1).clone().sub(p.at(-2)).normalize().toArray(), radius)
    }
  }
  function guardrail(a, b, height = .95) {
    const av = V(a), bv = V(b), distance = av.distanceTo(bv), n = Math.max(1, Math.ceil(distance / 1.2))
    for (let i = 0; i <= n; i++) {
      const p = av.clone().lerp(bv, i / n)
      rod(p.toArray(), p.clone().add(new T.Vector3(0, height, 0)).toArray(), .021, 'safety')
    }
    for (const h of [height * .52, height]) rod(av.clone().add(new T.Vector3(0, h, 0)).toArray(), bv.clone().add(new T.Vector3(0, h, 0)).toArray(), .022, 'safety')
    member(av.clone().add(new T.Vector3(0, .07, 0)).toArray(), bv.clone().add(new T.Vector3(0, .07, 0)).toArray(), .045, .12, 'safety')
  }
  function deck(x, y, z, w, d, rails = false, entrance = false, holes = []) {
    for (const zz of [z - d / 2, z + d / 2]) box(w + .12, .17, .13, 'steel', x, y - .07, zz)
    for (const xx of [x - w / 2, x + w / 2]) box(.13, .17, d, 'steel', xx, y - .07, z)
    const gap = film ? .2 : .3, count = Math.ceil(w / gap)
    const spans = (lo, hi, gaps) => {
      let parts = [[lo, hi]]
      for (const [a, b] of gaps) parts = parts.flatMap(([l, r]) => b <= l || a >= r ? [[l, r]] : [[l, Math.max(l, a)], [Math.min(r, b), r]].filter(([u, v]) => v - u > .025))
      return parts
    }
    for (let i = 0; i <= count; i++) {
      const xx = x - w / 2 + w * i / count
      const gaps = holes.filter(h => Math.abs(xx - h.x) < h.r).map(h => {
        const dz = Math.sqrt(h.r * h.r - (xx - h.x) ** 2)
        return [h.z - dz, h.z + dz]
      })
      for (const [a, b] of spans(z - d / 2, z + d / 2, gaps)) box(.045, .035, b - a, 'grating', xx, y + .02, (a + b) / 2)
    }
    for (let zz = z - d / 2; zz <= z + d / 2; zz += .65) {
      const gaps = holes.filter(h => Math.abs(zz - h.z) < h.r).map(h => {
        const dx = Math.sqrt(h.r * h.r - (zz - h.z) ** 2)
        return [h.x - dx, h.x + dx]
      })
      for (const [a, b] of spans(x - w / 2, x + w / 2, gaps)) box(b - a, .03, .028, 'grating', (a + b) / 2, y + .028, zz)
    }
    if (rails) {
      guardrail([x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2])
      guardrail([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2])
      guardrail([x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2])
      if (!entrance) guardrail([x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2])
      else {
        const e = z + d / 2 - 1.35
        guardrail([x - w / 2, y, z - d / 2], [x - w / 2, y, e - .55])
        guardrail([x - w / 2, y, e + .55], [x - w / 2, y, z + d / 2])
      }
    }
  }
  function stair(a, b, width = .86) {
    const av = V(a), bv = V(b), horizontal = bv.clone().sub(av); horizontal.y = 0
    const length = horizontal.length(), dir = horizontal.normalize(), side = new T.Vector3(dir.z, 0, -dir.x)
    const steps = Math.ceil((b[1] - a[1]) / .185), angle = Math.atan2(dir.x, dir.z)
    for (let i = 0; i < steps; i++) {
      const q = av.clone().lerp(bv, (i + .5) / steps)
      q.y += (b[1] - a[1]) / steps * .45
      box(width, .045, length / steps + .045, 'grating', q.x, q.y, q.z, [0, angle, 0])
    }
    for (const s of [-1, 1]) {
      const lo = av.clone().addScaledVector(side, s * width / 2), hi = bv.clone().addScaledVector(side, s * width / 2)
      member(lo.toArray(), hi.toArray(), .08, .14)
      rod(lo.clone().add(new T.Vector3(0, .96, 0)).toArray(), hi.clone().add(new T.Vector3(0, .96, 0)).toArray(), .024, 'safety')
      rod(lo.clone().add(new T.Vector3(0, .51, 0)).toArray(), hi.clone().add(new T.Vector3(0, .51, 0)).toArray(), .018, 'safety')
      for (let n = 0; n <= 4; n++) {
        const p = lo.clone().lerp(hi, n / 4)
        rod(p.toArray(), p.clone().add(new T.Vector3(0, .96, 0)).toArray(), .022, 'safety')
      }
    }
    counters.stairs++
  }
  function ladder(x, z, bottom, top, cage = false) {
    for (const xx of [x - .23, x + .23]) rod([xx, bottom, z], [xx, top + .85, z], .024, 'metal')
    for (let y = bottom + .12; y <= top + .12; y += .25) rod([x - .23, y, z], [x + .23, y, z], .019, 'metal')
    for (let y = bottom + .2; y <= top; y += 1.2) for (const xx of [x - .23, x + .23]) rod([xx, y, z], [xx, y, z - .25], .024, 'steel')
    if (cage && top - bottom > 3) {
      for (let y = bottom + 2.1; y < top + .65; y += .75) ring(.36, 'safety', [x, y, z + .14])
      for (const angle of [-.1, .22, .5, .78, 1.1].map(a => a * PI)) {
        const xx = x + Math.cos(angle) * .36, zz = z + .14 + Math.sin(angle) * .36
        rod([xx, bottom + 2.1, zz], [xx, top + .65, zz], .013, 'safety')
      }
    }
  }
  function footing(x, z, w = .65, d = .65) {
    box(w, .17, d, 'concrete', x, groundY + .085, z)
    box(w * .7, .07, d * .7, 'metal', x, groundY + .205, z)
  }
  function frame(x, z, w, d, levels, holes = []) {
    const xs = [x - w / 2, x, x + w / 2], zs = [z - d / 2, z, z + d / 2], top = levels.at(-1) + .17
    for (const xx of xs) for (const zz of zs) {
      footing(xx, zz)
      box(.16, top - groundY, .16, 'steel', xx, (top + groundY) / 2, zz)
    }
    for (const y of levels) {
      for (const zz of zs) box(w, .22, .15, 'steel', x, y - .11, zz)
      for (const xx of xs) box(.15, .22, d, 'steel', xx, y - .11, z)
      deck(x, y, z, w, d, true, true, holes)
    }
    const rows = [groundY + .25, ...levels]
    for (let i = 1; i < rows.length; i++) {
      for (const zz of [z - d / 2, z + d / 2]) {
        member([x - w / 2, rows[i - 1], zz], [x, rows[i], zz], .085, .085)
        member([x, rows[i - 1], zz], [x - w / 2, rows[i], zz], .085, .085)
      }
      member([x + w / 2, rows[i - 1], z - d / 2], [x + w / 2, rows[i], z], .085, .085)
      member([x + w / 2, rows[i], z - d / 2], [x + w / 2, rows[i - 1], z], .085, .085)
    }
    counters.structuralFrames++
  }
  function verticalVessel(x, z, radius, height, platform = true) {
    const bottom = groundY + .6, top = bottom + height
    footing(x, z, radius * 2.6, radius * 2.6)
    cylinder(radius * .83, .55, 'steel', x, groundY + .4, z)
    cylinder(radius * .98, .11, 'metal', x, groundY + .27, z)
    cylinder(radius, height, 'insulation', x, bottom + height / 2, z)
    sphere([radius, radius * .46, radius], 'insulation', [x, top, z])
    sphere([radius, radius * .35, radius], 'insulation', [x, bottom, z])
    for (let y = bottom + .35; y < top - .15; y += 1.05) cylinder(radius * 1.012, .032, 'metal', x, y, z)
    cylinder(.14, .38, 'metal', x, top + radius * .52, z)
    flange([x, top + radius * .65, z], [0, 1, 0], .14)
    for (const y of [bottom + height * .23, bottom + height * .74]) {
      pipe([[x, y, z], [x, y, z + radius + .5], [x + 1.35, y, z + radius + .5]], .065, 'paint')
      cylinder(.11, .13, 'dark', x + 1.28, y, z + radius + .5, [0, 0, PI / 2])
    }
    if (platform) {
      const y = top - .65, r = radius + .47
      add('annulus', 'grating', [x, y, z], [r, r, r], [-PI / 2, 0, 0])
      ring(r, 'steel', [x, y, z])
      for (const yy of [y + .5, y + .96]) add('accessRing', 'safety', [x, yy, z], [r, r, r], [PI / 2, 0, 0])
      for (let i = 0; i < 16; i++) {
        const a = i * PI / 8, xx = x + Math.cos(a) * r, zz = z + Math.sin(a) * r
        if (zz > z + radius + .25 && Math.abs(xx - x) < .45) continue
        rod([xx, y, zz], [xx, y + .96, zz], .021, 'safety')
      }
      ladder(x, z + radius + .49, groundY + .25, y, true)
    }
    counters.apparatus++
  }
  function horizontalVessel(x, y, z, radius = .65, length = 3.9, supportY = groundY) {
    cylinder(radius, length, 'insulation', x, y, z, [0, 0, PI / 2])
    for (const sign of [-1, 1]) {
      sphere([radius * .45, radius, radius], 'insulation', [x + sign * length / 2, y, z])
      ring(radius * 1.025, 'metal', [x + sign * (length / 2 - .1), y, z], [0, PI / 2, 0])
      pipe([[x + sign * (length / 2 + .12), y, z], [x + sign * (length / 2 + .8), y, z]], .1, 'metal')
      const sx = x + sign * length * .31
      box(.35, y - radius - supportY, radius * 1.6, 'steel', sx, (y - radius + supportY) / 2, z)
      if (supportY === groundY) footing(sx, z, .8, radius * 2.1)
      else box(.65, .09, radius * 1.9, 'metal', sx, supportY + .045, z)
    }
    for (const xx of [-length * .26, 0, length * .26]) ring(radius * 1.008, 'metal', [x + xx, y, z], [0, PI / 2, 0])
    cylinder(.16, .27, 'metal', x + length * .2, y + radius + .1, z)
    flange([x + length * .2, y + radius + .23, z], [0, 1, 0], .16)
    counters.apparatus++
  }
  function pumpSkid(x, z) {
    box(3.35, .13, 1.9, 'concrete', x, groundY + .085, z)
    box(2.9, .1, 1.52, 'steel', x, groundY + .22, z)
    for (const dz of [-.48, .48]) {
      const y = groundY + .52
      cylinder(.23, .86, 'paint', x - .5, y, z + dz, [0, 0, PI / 2])
      for (let dx = -.78; dx < -.23; dx += .09) cylinder(.238, .018, 'steel', x + dx, y, z + dz, [0, 0, PI / 2])
      cylinder(.1, .28, 'metal', x + .04, y, z + dz, [0, 0, PI / 2])
      sphere([.25, .26, .25], 'paint', [x + .28, y, z + dz])
      box(.6, .18, .45, 'steel', x - .5, groundY + .3, z + dz)
      box(.45, .16, .42, 'steel', x + .28, groundY + .3, z + dz)
      pipe([[x + .28, y, z + dz], [x + 1.2, y, z + dz], [x + 1.2, groundY + 1.28, z + dz], [x + .3, groundY + 1.28, z + dz]], .075, 'metal')
      cylinder(.07, .3, 'dark', x + .6, groundY + 1.4, z + dz)
      add('wheel', 'safety', [x + .6, groundY + 1.57, z + dz], [.15, .15, .15], [PI / 2, 0, 0])
      counters.pumps++
    }
  }
  function airCooler(x, y, z, w = 5.2, d = 2.55) {
    box(w, .4, d, 'dark', x, y, z)
    for (let dx = -w / 2 + .1; dx < w / 2; dx += .17) box(.028, .1, d - .18, 'metal', x + dx, y + .25, z)
    for (const zz of [z - d / 2, z + d / 2]) box(w, .42, .11, 'steel', x, y, zz)
    for (const xx of [x - w / 2, x + w / 2]) box(.11, .42, d, 'steel', xx, y, z)
    for (const dx of [-w * .25, w * .25]) {
      const r = .87, yy = y + .48
      add('openCylinder', 'metal', [x + dx, yy, z], [r, .3, r])
      ring(r, 'metal', [x + dx, yy + .15, z])
      cylinder(.15, .12, 'metal', x + dx, yy + .025, z)
      for (let i = 0; i < 5; i++) {
        const a = i * 2 * PI / 5 + .32
        box(.23, .045, .64, 'paint', x + dx + Math.sin(a) * .37, yy + .02, z + Math.cos(a) * .37, [.08, a, .12])
      }
      for (let c = -.65; c <= .65; c += .26) {
        const h = Math.sqrt(r * r - c * c) * .97
        rod([x + dx - h, yy + .17, z + c], [x + dx + h, yy + .17, z + c], .011, 'metal')
        rod([x + dx + c, yy + .17, z - h], [x + dx + c, yy + .17, z + h], .011, 'metal')
      }
      counters.fans++
    }
  }
  function building(x, z, w, d, h) {
    box(w + .35, .18, d + .35, 'concrete', x, groundY + .09, z)
    box(w, h, d, 'concrete', x, groundY + h / 2 + .12, z)
    box(w + .4, .16, d + .42, 'paint', x, groundY + h + .17, z)
    for (let dx = -w / 2; dx <= w / 2; dx += .35) box(.024, .027, d + .4, 'steel', x + dx, groundY + h + .268, z)
    for (let dx = -w / 2 + .2; dx <= w / 2 - .1; dx += 1.1) box(.019, h - .18, .018, 'steel', x + dx, groundY + h / 2 + .12, z + d / 2 + .012)
    box(.8, 1.85, .035, 'paint', x - w * .23, groundY + 1.06, z + d / 2 + .025)
    box(.06, .23, .06, 'metal', x - w * .23 + .28, groundY + 1.1, z + d / 2 + .06)
    for (const dx of [0, w * .27]) {
      box(.9, .73, .045, 'metal', x + dx, groundY + 1.66, z + d / 2 + .025)
      box(.8, .63, .055, 'dark', x + dx, groundY + 1.66, z + d / 2 + .04)
      box(.035, .66, .065, 'metal', x + dx, groundY + 1.66, z + d / 2 + .05)
    }
    for (const dx of [-w * .24, w * .24]) {
      cylinder(.095, .34, 'metal', x + dx, groundY + h + .4, z - d * .2)
      cylinder(.17, .05, 'metal', x + dx, groundY + h + .58, z - d * .2)
    }
  }

  // Ground and circulation. All foreground details are flat and remain below hero feet.
  box(66, .18, 57, 'soil', 0, groundY - .15, -16)
  box(40, .1, 30, 'concrete', 0, groundY - .045, -12)
  box(9.7, .08, 7.6, 'concrete', 0, groundY + .025, -.2)
  box(57, .045, 4.8, 'asphalt', 0, groundY -.012, 5.5)
  box(4.5, .045, 32, 'asphalt', 22, groundY -.012, -11.9)
  box(48.5, .045, 4.2, 'asphalt', -1.5, groundY -.012, -29.8)
  for (const x of [-18, -12, -6, 0, 6, 12, 18]) box(.018, .008, 29.5, 'dark', x, groundY + .012, -12)
  for (const z of [-24, -18, -12, -6, 2.85]) box(39.8, .008, .016, 'dark', 0, groundY + .013, z)
  for (const z of [3.1, 7.87]) box(56, .055, .15, 'concrete', 0, groundY + .025, z)
  for (let x = -26; x <= 26; x += 3.7) box(1.7, .008, .08, 'marking', x, groundY + .021, 5.5)
  for (const x of [19.72, 24.27]) box(.13, .065, 31.7, 'concrete', x, groundY + .03, -11.9)
  // Two real drainage slots, with repeated grate bars rather than a black painted stripe.
  for (const x of [-16, 16]) {
    box(2.6, .045, .25, 'dark', x, groundY + .015, 2.62)
    for (let n = 0; n < 16; n++) box(.025, .02, .25, 'metal', x - 1.23 + n * .164, groundY + .048, 2.62)
  }

  // Left service structure: three open decks, diagonal braces and switchback stairs.
  const levels = [2.35, 4.7, 7.05].map(y => groundY + y)
  frame(-10.5, -11.5, 5.7, 6.3, levels, [{ x: -11.8, z: -12.4, r: .66 }, { x: -9.45, z: -12.4, r: .73 }])
  for (let i = 0; i < levels.length; i++) {
    const bottom = i ? levels[i - 1] : groundY + .18
    const from = i % 2 ? -9.7 : -6.1, to = i % 2 ? -6.1 : -9.7
    stair([-14.35, bottom, from], [-14.35, levels[i], to])
    deck(-14.35, levels[i], to, 1.2, 1.1)
    guardrail([-14.95, levels[i], to - .55], [-14.95, levels[i], to + .55])
    if (to === -9.7) deck(-13.55, levels[i], to, 1.25, .95)
    else {
      deck(-13.68, levels[i], -7.9, 1.25, 3.6)
      guardrail([-14.3, levels[i], -7.95], [-14.3, levels[i], -6.1])
    }
  }
  verticalVessel(-11.8, -12.4, .57, 5.75, false)
  verticalVessel(-9.45, -12.4, .64, 6.1, false)
  for (let i = 0; i < 4; i++) {
    const yy = groundY + 1.1 + i * 1.23
    pipe([[-12.7, yy, -13.8], [-12.7, yy, -9.0], [-8.0, yy, -9.0], [-8.0, yy + .72, -9.0]], .07, i % 2 ? 'metal' : 'paint')
  }

  // Right apparatus deck and air cooler; the foreground remains open for cutaways.
  frame(10.25, -12.65, 5.9, 5.2, [groundY + 2.55, groundY + 5.05])
  horizontalVessel(10.25, groundY + 1.55, -12.5, .63, 3.9)
  horizontalVessel(10.25, groundY + 3.65, -12.5, .5, 3.65, groundY + 2.55)
  airCooler(10.25, groundY + 5.46, -12.65)
  ladder(7.3, -10.25, groundY + .2, groundY + 5.05, true)
  for (const zz of [-13.4, -11.8]) pipe([[8.0, groundY + 2.0, zz], [7.0, groundY + 2.0, zz], [7.0, groundY + 4.2, zz], [8.0, groundY + 4.2, zz]], .09, 'paint')
  verticalVessel(-17.4, -17.9, .73, 7.25)
  verticalVessel(3.5, -18.1, .8, 5.5)
  verticalVessel(6.6, -18.3, .92, 7.25)
  horizontalVessel(16.7, groundY + 1.35, -22.8, .73, 3.1)

  // Main two-level pipe rack. Columns, footings, lateral beams and knees are separate.
  const rackYs = [groundY + 2.5, groundY + 4.25]
  for (let x = -20; x <= 20; x += 5) {
    for (const z of [-22.0, -19.2]) {
      footing(x, z, .62, .62)
      box(.15, 4.45, .15, 'steel', x, groundY + 2.33, z)
    }
    for (const y of rackYs) {
      box(.18, .19, 3.1, 'steel', x, y, -20.6)
      for (const z of [-21.8, -19.4]) member([x, y - .7, z], [x, y, z + (z < -20 ? .62 : -.62)], .08)
    }
  }
  for (const y of rackYs) for (const z of [-22.0, -19.2]) box(40, .17, .13, 'steel', 0, y, z)
  for (const x of [-17.5, -7.5, 7.5, 17.5]) {
    member([x - 2.5, groundY + .35, -22], [x + 2.5, rackYs[1], -22], .075)
    member([x + 2.5, groundY + .35, -22], [x - 2.5, rackYs[1], -22], .075)
  }
  deck(0, rackYs[1] + .12, -18.86, 39.9, .7)
  guardrail([-20, rackYs[1] + .12, -18.5], [20, rackYs[1] + .12, -18.5])
  ladder(-19.1, -18.48, groundY + .18, rackYs[1] + .12, true)
  for (let n = 0; n < 7; n++) {
    const z = -21.72 + n * .33, y = rackYs[n > 3 ? 0 : 1] + .2, radius = n % 3 === 0 ? .105 : .065
    pipe([[-20.6, y, z], [20.6, y, z]], radius, n % 3 === 1 ? 'paint' : 'metal')
    for (let x = -15; x <= 15; x += 10) flange([x, y, z], [1, 0, 0], radius)
    for (let x = -20; x <= 20; x += 5) box(.23, .11, .28, 'dark', x, y - radius - .035, z)
  }
  // L-shaped branch on the right, with supported parallel pipes and actual radius elbows.
  for (const z of [-18.5, -13.2, -7.9]) {
    for (const x of [14.55, 16.65]) {
      footing(x, z, .55, .55)
      box(.13, 3.45, .13, 'steel', x, groundY + 1.88, z)
    }
    box(2.35, .18, .15, 'steel', 15.6, groundY + 3.57, z)
    member([14.55, groundY + .3, z], [16.65, groundY + 3.5, z], .07)
  }
  for (const x of [14.55, 16.65]) box(.13, .17, 15, 'steel', x, groundY + 3.57, -13.3)
  for (let i = 0; i < 4; i++) {
    const x = 14.95 + i * .38, y = groundY + 3.8, z = -20.8 + i * .33
    pipe([[10, y, z], [x, y, z], [x, y, -6.1], [x, groundY + .8, -6.1], [12.1, groundY + .8, -6.1]], .07, i === 1 ? 'paint' : 'metal')
  }
  pumpSkid(8.7, -6.8); pumpSkid(-8.8, -5.9)
  pipe([[8.98, groundY + .52, -6.32], [11.4, groundY + .52, -6.32], [11.4, groundY + 1.18, -6.32], [12.1, groundY + 1.18, -6.32]], .06, 'metal')
  pipe([[-8.52, groundY + .52, -5.42], [-6.4, groundY + .52, -5.42], [-6.4, groundY + 1.5, -5.42], [-6.4, groundY + 1.5, -9]], .07, 'paint')

  building(-15.9, -25.3, 6.4, 3.7, 2.65)
  building(17.2, -6.3, 3.15, 2.35, 2.1)
  for (const [x, z] of [[-6.3, -8.2], [12.7, -8.2], [-18.7, -23.6]]) {
    box(.72, .12, .5, 'concrete', x, groundY + .08, z)
    box(.62, 1.1, .34, 'paint', x, groundY + .68, z)
    box(.015, .96, .02, 'dark', x, groundY + .68, z + .18)
    box(.025, .2, .035, 'metal', x + .2, groundY + .69, z + .19)
  }
  // Sparse bounded greenery and a distant utilitarian fence, not a copied forest landscape.
  function fence(a, b) {
    const av = V(a), bv = V(b), length = av.distanceTo(bv), count = Math.ceil(length / 2.4)
    for (let n = 0; n <= count; n++) {
      const p = av.clone().lerp(bv, n / count)
      rod([p.x, groundY, p.z], [p.x, groundY + 1.7, p.z], .028, 'steel')
    }
    for (const h of [.3, .75, 1.2, 1.62]) rod([a[0], groundY + h, a[2]], [b[0], groundY + h, b[2]], .012, 'metal')
    const wires = Math.ceil(length / .25)
    for (let n = 0; n <= wires; n++) {
      const p = av.clone().lerp(bv, n / wires)
      rod([p.x, groundY + .25, p.z], [p.x, groundY + 1.65, p.z], .006, 'metal')
    }
  }
  fence([-27, 0, -32.3], [18, 0, -32.3]); fence([26.5, 0, -32.3], [26.5, 0, -4])
  const grovePositions=[]
  for (let i = 0; i < (film ? 17 : 12); i++) {
    // Irregular broadleaf crowns with visible forks and gaps; no cone conifers.
    const x=-28+i*55/(film?16:11)+(rng()-.5)*1.25,z=-36-rng()*5.5
    grovePositions.push({x,z,height:4.4+rng()*2.9,width:.86+rng()*.3})
  }
  const grove=createBroadleafGrove({positions:grovePositions,groundY,seed:seed+71,quality})
  group.add(grove.group);counters.trees=grovePositions.length
  for (let i = 0; i < (film ? 48 : 24); i++) {
    const side = i % 2 ? -1 : 1, x = side * (26.9 + rng() * 4.4), z = -30 + rng() * 23, r = .18 + rng() * .4
    add('shrub', 'leaf', [x, groundY + r * .55, z], [r * 1.1, r * .8, r], [rng() * .4, rng() * PI, rng() * .3], .83 + rng() * .28)
  }
  // Ground-cover tufts are restricted outside the concrete and roads.
  for (let i = 0; i < (film ? 160 : 70); i++) {
    const side = i % 2 ? -1 : 1, x = side * (25.3 + rng() * 6), z = -31 + rng() * 31
    const h = .07 + rng() * .13
    add('blade', 'leaf', [x, groundY, z], [.025 + rng() * .025, h, .04], [0, rng() * PI, (rng() - .5) * .45], .9 + rng() * .17)
  }

  let instances = 0, triangles = 0, shadowCasterBatches = 0
  const color = new T.Color()
  for (const [key, batch] of batches) {
    const geo = geometries[batch.geometry], count = batch.transforms.length
    const mesh = new T.InstancedMesh(geo, materials[batch.material], count)
    mesh.name = `Industrial_${key.replace(':', '_')}`
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage)
    for (let n = 0; n < count; n++) {
      mesh.setMatrixAt(n, batch.transforms[n])
      if (batch.material === 'leaf') mesh.setColorAt(n, color.setScalar(batch.shades[n]))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.castShadow = !['soil', 'asphalt', 'concrete', 'marking'].includes(batch.material)
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
    instances += count
    triangles += count * ((geo.index?.count || geo.attributes.position.count) / 3)
    if (mesh.castShadow) shadowCasterBatches++
  }
  const stats = {
    drawCalls: batches.size + grove.stats.allocatedDrawBatches,
    basePassDrawCalls: batches.size + grove.stats.allocatedDrawBatches,
    shadowCasterBatches,
    instances: instances + grove.stats.instances,
    triangles: Math.round(triangles + grove.stats.allocatedTriangles),
    coneTrees: 0,
    foliage: grove.stats,
    ...counters,
    quality,
    seed,
    heroClearance: group.userData.heroClearance
  }
  group.userData.stats = stats
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    grove.dispose()
    const textures = new Set()
    for (const material of Object.values(materials)) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
      material.dispose()
    }
    for (const texture of textures) texture.dispose()
    for (const geometry of Object.values(geometries)) geometry.dispose()
    for (const mesh of group.children) mesh.dispose?.()
    group.clear()
  }
  return { group, materials, stats, dispose }
}
