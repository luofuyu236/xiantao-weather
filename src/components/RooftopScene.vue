<template>
  <div ref="host" class="rooftop">
    <canvas ref="canvas" class="roof-canvas"></canvas>
    <div class="scrim"></div>

    <div class="hero">
      <div class="tag">当前实况 · {{ location.name }}</div>
      <div class="temp mono">{{ temp }}<span>{{ sym }}</span></div>
      <div class="cond">
        {{ meta.text }}
        <em>体感 {{ feels }}{{ sym }}</em>
      </div>
      <div class="range">
        最高 <b>{{ max }}°</b><span>/</span>最低 <b>{{ min }}°</b>
      </div>
      <div class="chips">
        <span>降水 {{ focus.pop }}%</span>
        <span>湿度 {{ focus.humidity }}%</span>
        <span>{{ windName(focus.windDir) }}风 {{ focus.wind.toFixed(1) }} m/s</span>
      </div>
    </div>

    <div class="env-hud">
      <i :style="{ background: periodColor, boxShadow: `0 0 10px ${periodColor}` }"></i>
      {{ period }}环境 · {{ meta.text }} · {{ windName(focus.windDir) }}风
      {{ focus.wind.toFixed(1) }} m/s · 能见度 {{ focus.visibility.toFixed(1) }} km
    </div>

    <div class="roof-updated">数据更新 {{ updated }} · 可拖动旋转视角</div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { weatherMeta, windName } from '../data/weather'

const props = defineProps({
  focus: { type: Object, required: true },
  day: { type: Object, default: null },
  unit: { type: String, default: 'C' },
  location: { type: Object, required: true },
  updated: { type: String, default: '—' },
})

const host = ref(null)
const canvas = ref(null)

const meta = computed(() => weatherMeta(props.focus.code))
const period = computed(() => {
  const h = props.focus.hour
  if (h < 5 || h >= 19) return '夜间'
  if (h < 7) return '黎明'
  if (h < 17) return '日间'
  return '黄昏'
})
const periodColor = computed(() =>
  period.value === '日间' ? '#ffd166' : period.value === '夜间' ? '#8fb8ff' : '#ff9f43'
)
const sym = computed(() => (props.unit === 'C' ? '°C' : '°F'))

function conv(c) {
  return props.unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32)
}
const temp = computed(() => conv(props.focus.temp))
const feels = computed(() => conv(props.focus.feels))
const max = computed(() => (props.day ? conv(props.day.max) : '—'))
const min = computed(() => (props.day ? conv(props.day.min) : '—'))

let renderer
let scene
let camera
let controls
let lastTime = performance.now()
let startTime = lastTime
let raf
let resizeObs

let skyCanvas
let skyCtx
let skyTex
let stars
let starMat
let sunMesh
let sunGlow
let moonMesh
let moonGlow
let cloudGroup
let cloudSprites = []
let cloudSpeed = 0.4
let rain
let snow
let hemi
let sunLight
let ambient
let beaconMat
let beaconLight
let ledMats = []
let cityMats = []
let floorMat
let puddleGroup
let fans = []
let windsock
let billboardCtx
let billboardTex
let billboardGlowMat

const ROOF = { w: 18, d: 14 }

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, ctx: c.getContext('2d') }
}

function makeGlowTexture() {
  const { c, ctx } = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function makeCloudTexture() {
  const { c, ctx } = makeCanvas(256, 128)
  ctx.clearRect(0, 0, 256, 128)
  const blobs = [
    [70, 80, 46],
    [120, 62, 54],
    [170, 78, 44],
    [95, 90, 38],
    [145, 92, 40],
  ]
  for (const [x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(255,255,255,.95)')
    g.addColorStop(0.6, 'rgba(235,245,255,.5)')
    g.addColorStop(1, 'rgba(220,235,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function makeFloorTexture() {
  const { c, ctx } = makeCanvas(512, 512)
  ctx.fillStyle = '#8a95a3'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
  }
  ctx.strokeStyle = '#aab6c4'
  ctx.lineWidth = 3
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 512)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(512, i)
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 2.4)
  t.anisotropy = 4
  return t
}

function makeWindowTexture() {
  const { c, ctx } = makeCanvas(64, 128)
  ctx.fillStyle = '#0a1220'
  ctx.fillRect(0, 0, 64, 128)
  for (let y = 6; y < 122; y += 10) {
    for (let x = 6; x < 58; x += 10) {
      const lit = Math.random() < 0.42
      ctx.fillStyle = lit ? `rgba(255,214,150,${0.55 + Math.random() * 0.45})` : '#132033'
      ctx.fillRect(x, y, 6, 6)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function buildSky() {
  skyCanvas = document.createElement('canvas')
  skyCanvas.width = 8
  skyCanvas.height = 256
  skyCtx = skyCanvas.getContext('2d')
  skyTex = new THREE.CanvasTexture(skyCanvas)
  skyTex.colorSpace = THREE.SRGBColorSpace
  const geo = new THREE.SphereGeometry(220, 32, 16)
  const mat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  scene.add(new THREE.Mesh(geo, mat))
}

function paintSky(top, bottom) {
  const g = skyCtx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, top.getStyle())
  g.addColorStop(0.62, top.clone().lerp(bottom, 0.55).getStyle())
  g.addColorStop(1, bottom.getStyle())
  skyCtx.fillStyle = g
  skyCtx.fillRect(0, 0, 8, 256)
  skyTex.needsUpdate = true
}

function buildStars() {
  const n = 900
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 0.9 + 0.05)
    const r = 195
    pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r
    pos[i * 3 + 1] = Math.cos(phi) * r
    pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  starMat = new THREE.PointsMaterial({
    color: 0xdff1ff,
    size: 1.5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  })
  stars = new THREE.Points(geo, starMat)
  scene.add(stars)
}

function buildSunMoon() {
  const glowTex = makeGlowTexture()
  sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe6a8, fog: false })
  )
  sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffcf7a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  )
  sunGlow.scale.set(52, 52, 1)
  moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xe8f3ff, fog: false })
  )
  moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xa9c8ff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  )
  moonGlow.scale.set(32, 32, 1)
  scene.add(sunMesh, sunGlow, moonMesh, moonGlow)
}

function buildCity() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: 0x050b14, roughness: 1 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -30
  scene.add(ground)

  const textures = [makeWindowTexture(), makeWindowTexture(), makeWindowTexture(), makeWindowTexture()]
  cityMats = textures.map(
    (t) =>
      new THREE.MeshStandardMaterial({
        color: 0x18283c,
        emissive: 0xffc98a,
        emissiveMap: t,
        emissiveIntensity: 0.15,
        roughness: 0.85,
        metalness: 0.1,
      })
  )

  const rand = mulberry(9182)
  for (let i = 0; i < 56; i++) {
    const angle = (i / 56) * Math.PI * 2 + rand() * 0.08
    const radius = 78 + rand() * 62
    const h = 12 + rand() * 20
    const w = 7 + rand() * 9
    const d = 7 + rand() * 9
    const mat = cityMats[i % cityMats.length]
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    box.position.set(Math.cos(angle) * radius, -30 + h / 2, Math.sin(angle) * radius)
    box.rotation.y = -angle
    scene.add(box)
  }

  // 远处地标塔楼，只露出天际线顶部
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.3
    const radius = 132 + rand() * 42
    const h = 34 + rand() * 20
    const w = 8 + rand() * 5
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), cityMats[i % cityMats.length])
    box.position.set(Math.cos(angle) * radius, -30 + h / 2, Math.sin(angle) * radius)
    box.rotation.y = -angle
    scene.add(box)
  }
}

function mulberry(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function addBox(group, w, h, d, x, y, z, color, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.7,
    metalness: opts.metalness ?? 0.25,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  if (opts.rotY) mesh.rotation.y = opts.rotY
  group.add(mesh)
  return mesh
}

function buildRooftop() {
  const roof = new THREE.Group()
  scene.add(roof)

  floorMat = new THREE.MeshStandardMaterial({
    map: makeFloorTexture(),
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.12,
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOF.w, ROOF.d), floorMat)
  floor.rotation.x = -Math.PI / 2
  roof.add(floor)

  const concrete = 0x54687c
  const metal = 0x6d8298
  const dark = 0x17222f

  // 女儿墙
  addBox(roof, ROOF.w + 0.4, 0.55, 0.35, 0, 0.275, -ROOF.d / 2 - 0.1, concrete)
  addBox(roof, ROOF.w + 0.4, 0.55, 0.35, 0, 0.275, ROOF.d / 2 + 0.1, concrete)
  addBox(roof, 0.35, 0.55, ROOF.d, -ROOF.w / 2 - 0.1, 0.275, 0, concrete)
  addBox(roof, 0.35, 0.55, ROOF.d, ROOF.w / 2 + 0.1, 0.275, 0, concrete)

  // 前侧护栏
  const railMat = new THREE.MeshStandardMaterial({ color: metal, roughness: 0.4, metalness: 0.8 })
  for (let x = -8; x <= 8; x += 1.6) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), railMat)
    post.position.set(x, 0.9, ROOF.d / 2 + 0.05)
    roof.add(post)
  }
  for (const y of [1.35, 0.85]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, ROOF.w, 8), railMat)
    bar.rotation.z = Math.PI / 2
    bar.position.set(0, y, ROOF.d / 2 + 0.05)
    roof.add(bar)
  }

  // 楼顶灯带
  for (const [x, z, w] of [
    [0, -ROOF.d / 2 - 0.12, ROOF.w - 0.6],
    [0, ROOF.d / 2 + 0.12, ROOF.w - 0.6],
  ]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x38d6ff, transparent: true, opacity: 0.6 })
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.05), mat)
    strip.position.set(x, 0.58, z)
    roof.add(strip)
    ledMats.push(mat)
  }

  // 楼梯间
  addBox(roof, 3.4, 2.6, 2.9, -5.6, 1.3, -3.6, 0x3f546b, { roughness: 0.85 })
  addBox(roof, 3.7, 0.16, 3.2, -5.6, 2.68, -3.6, 0x2c3f57)
  addBox(roof, 0.95, 1.9, 0.08, -5.2, 0.95, -2.12, 0x0d1724)
  addBox(roof, 0.5, 0.28, 0.1, -6.1, 2.1, -2.12, 0x0e2a22, {
    emissive: 0x1f8a70,
    emissiveIntensity: 0.7,
  })
  const vent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x6a839c, roughness: 0.5, metalness: 0.7 })
  )
  vent.position.set(-4.6, 2.95, -3.0)
  roof.add(vent)

  // 空调外机
  function hvac(x, z, sx, sz) {
    addBox(roof, sx, 1.05, sz, x, 0.525, z, 0x4a6280, { roughness: 0.55, metalness: 0.5 })
    addBox(roof, sx * 0.9, 0.06, sz * 0.85, x, 1.08, z, 0x16222f)
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.05, 20),
      new THREE.MeshStandardMaterial({ color: 0x0d1724, roughness: 0.6 })
    )
    ring.position.set(x, 1.12, z)
    roof.add(ring)
    const blades = new THREE.Group()
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.02, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x8fb4d6, roughness: 0.35, metalness: 0.6 })
      )
      b.rotation.y = (i / 4) * Math.PI * 2
      b.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.3, 0, Math.sin((i / 4) * Math.PI * 2) * 0.3)
      blades.add(b)
    }
    blades.position.set(x, 1.16, z)
    roof.add(blades)
    fans.push(blades)
  }
  hvac(4.9, -3.4, 2.1, 1.5)
  hvac(6.9, -0.6, 1.6, 1.3)

  // 水箱
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 2.2, 24),
    new THREE.MeshStandardMaterial({ color: 0x5c7690, roughness: 0.5, metalness: 0.55 })
  )
  tank.position.set(-5.6, 2.2, 3.9)
  roof.add(tank)
  const tankTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 1.08, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x566f88, roughness: 0.4, metalness: 0.7 })
  )
  tankTop.position.set(-5.6, 3.32, 3.9)
  roof.add(tankTop)
  for (const [lx, lz] of [
    [-0.65, -0.65],
    [0.65, -0.65],
    [-0.65, 0.65],
    [0.65, 0.65],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a3b50, roughness: 0.6, metalness: 0.6 })
    )
    leg.position.set(-5.6 + lx, 0.55, 3.9 + lz)
    roof.add(leg)
  }

  // 光伏板
  for (const [x, z] of [
    [0.4, -4.9],
    [3.1, -4.9],
  ]) {
    const panel = addBox(roof, 2.4, 0.08, 1.4, x, 0.85, z, 0x123a5e, {
      roughness: 0.28,
      metalness: 0.55,
      emissive: 0x0a1f33,
      emissiveIntensity: 0.5,
    })
    panel.rotation.x = -0.42
    const frame = addBox(roof, 2.5, 0.06, 1.5, x, 0.79, z, 0x2c4058, { roughness: 0.5 })
    frame.rotation.x = -0.42
    for (const dx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6),
        new THREE.MeshStandardMaterial({ color: 0x2a3b50 })
      )
      leg.position.set(x + dx, 0.38, z + 0.3)
      roof.add(leg)
    }
  }

  // 天线 + 风向袋
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 5.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x9fb6cc, roughness: 0.35, metalness: 0.8 })
  )
  mast.position.set(7.4, 2.7, 4.1)
  roof.add(mast)
  for (const y of [3.4, 4.3]) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x9fb6cc, metalness: 0.8, roughness: 0.3 })
    )
    bar.position.set(7.4, y, 4.1)
    roof.add(bar)
  }
  beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3355,
    emissive: 0xff3355,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  })
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), beaconMat)
  beacon.position.set(7.4, 5.46, 4.1)
  roof.add(beacon)
  beaconLight = new THREE.PointLight(0xff3355, 0, 8)
  beaconLight.position.set(7.4, 5.5, 4.1)
  roof.add(beaconLight)

  windsock = new THREE.Group()
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.9, 10, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xff7f4d,
      emissive: 0xff5a1f,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.7,
    })
  )
  sock.rotation.z = -Math.PI / 2
  sock.position.x = 0.45
  windsock.add(sock)
  windsock.position.set(7.4, 4.5, 4.1)
  roof.add(windsock)

  // 管线
  for (const z of [-1.6, 1.1]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 5.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x40566e, roughness: 0.5, metalness: 0.65 })
    )
    pipe.rotation.z = Math.PI / 2
    pipe.position.set(-1.5, 0.12, z)
    roof.add(pipe)
  }
}

function buildBillboard() {
  const group = new THREE.Group()
  group.position.set(1.2, 3.35, -6.55)
  scene.add(group)

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 3.1, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x16283c, roughness: 0.45, metalness: 0.7 })
  )
  group.add(frame)

  billboardCanvas = document.createElement('canvas')
  billboardCanvas.width = 640
  billboardCanvas.height = 360
  billboardCtx = billboardCanvas.getContext('2d')
  billboardTex = new THREE.CanvasTexture(billboardCanvas)
  billboardTex.colorSpace = THREE.SRGBColorSpace
  const screenMat = new THREE.MeshBasicMaterial({ map: billboardTex })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.05, 2.75), screenMat)
  screen.position.z = 0.11
  group.add(screen)

  billboardGlowMat = new THREE.MeshBasicMaterial({
    color: 0x1f9fd0,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.5), billboardGlowMat)
  glow.position.z = -0.12
  group.add(glow)

  for (const x of [-1.8, 1.8]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a3b50, metalness: 0.7, roughness: 0.4 })
    )
    post.position.set(x, -2.25, 0)
    group.add(post)
  }
}

let billboardCanvas

function drawBillboard() {
  if (!billboardCtx) return
  const c = billboardCtx
  const W = 640
  const H = 360
  const g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#04121f')
  g.addColorStop(1, '#06283c')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  c.strokeStyle = 'rgba(56,214,255,.85)'
  c.lineWidth = 6
  c.strokeRect(6, 6, W - 12, H - 12)
  c.strokeStyle = 'rgba(56,214,255,.25)'
  c.lineWidth = 2
  c.strokeRect(16, 16, W - 32, H - 32)

  c.fillStyle = '#7fd8ff'
  c.font = '600 23px "Microsoft YaHei", sans-serif'
  c.fillText('仙桃数据谷 · 屋顶气象站', 30, 52)

  c.fillStyle = '#f2fbff'
  c.font = '700 104px Bahnschrift, "Microsoft YaHei", sans-serif'
  c.fillText(`${conv(props.focus.temp)}`, 28, 178)
  c.fillStyle = '#38d6ff'
  c.font = '600 34px Bahnschrift, sans-serif'
  c.fillText(sym.value, 238, 142)

  c.fillStyle = '#d6ecff'
  c.font = '500 30px "Microsoft YaHei", sans-serif'
  c.fillText(weatherMeta(props.focus.code).text, 30, 228)

  c.font = '500 21px "Microsoft YaHei", sans-serif'
  c.fillStyle = '#9fc6e6'
  const right = [
    `体感 ${conv(props.focus.feels)}${sym.value}`,
    `湿度 ${props.focus.humidity}%`,
    `${windName(props.focus.windDir)}风 ${props.focus.wind.toFixed(1)} m/s`,
    `降水概率 ${props.focus.pop}%`,
  ]
  right.forEach((t, i) => c.fillText(t, 392, 92 + i * 36))

  c.fillStyle = '#5f9fc8'
  c.font = '18px "Microsoft YaHei", sans-serif'
  c.fillText(
    `最高 ${props.day ? conv(props.day.max) : '—'}° / 最低 ${props.day ? conv(props.day.min) : '—'}°　·　更新 ${props.updated}`,
    30,
    318
  )
  billboardTex.needsUpdate = true
}

function buildClouds() {
  cloudGroup = new THREE.Group()
  scene.add(cloudGroup)
  const tex = makeCloudTexture()
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      color: 0xdcecff,
    })
    const s = new THREE.Sprite(mat)
    s.position.set((Math.random() - 0.5) * 170, 18 + Math.random() * 26, -90 + Math.random() * 110)
    const scale = 20 + Math.random() * 26
    s.scale.set(scale, scale * 0.5, 1)
    cloudGroup.add(s)
    cloudSprites.push(s)
  }
}

function buildRain() {
  const count = 1100
  const positions = new Float32Array(count * 6)
  const data = []
  for (let i = 0; i < count; i++) {
    data.push({
      x: (Math.random() - 0.5) * 36,
      y: Math.random() * 40 - 5,
      z: (Math.random() - 0.5) * 30,
      len: 0.6 + Math.random() * 0.8,
    })
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.LineBasicMaterial({
    color: 0xbfe6ff,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  })
  rain = new THREE.LineSegments(geo, mat)
  rain.visible = false
  rain.userData = { data, positions }
  scene.add(rain)
}

function buildSnow() {
  const count = 650
  const positions = new Float32Array(count * 3)
  const data = []
  for (let i = 0; i < count; i++) {
    data.push({
      x: (Math.random() - 0.5) * 34,
      y: Math.random() * 34 - 2,
      z: (Math.random() - 0.5) * 28,
      phase: Math.random() * Math.PI * 2,
    })
    positions[i * 3] = data[i].x
    positions[i * 3 + 1] = data[i].y
    positions[i * 3 + 2] = data[i].z
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({
    color: 0xeaf8ff,
    size: 0.22,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  })
  snow = new THREE.Points(geo, mat)
  snow.visible = false
  snow.userData = { data, positions }
  scene.add(snow)
}

function buildPuddles() {
  puddleGroup = new THREE.Group()
  puddleGroup.visible = false
  scene.add(puddleGroup)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0b1c2a,
    roughness: 0.08,
    metalness: 0.9,
    transparent: true,
    opacity: 0.55,
  })
  const spots = [
    [-2.4, 1.6, 1.6],
    [1.8, 2.7, 1.2],
    [-0.6, -1.9, 2.0],
    [3.6, 1.2, 1.0],
    [-3.8, -1.0, 1.3],
  ]
  for (const [x, z, r] of spots) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), mat)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.015, z)
    puddleGroup.add(m)
  }
}

function buildLights() {
  hemi = new THREE.HemisphereLight(0xbcd9ff, 0x33414f, 1.0)
  scene.add(hemi)
  sunLight = new THREE.DirectionalLight(0xfff2d6, 2.0)
  sunLight.position.set(30, 50, -20)
  scene.add(sunLight)
  ambient = new THREE.AmbientLight(0x4a6d90, 0.68)
  scene.add(ambient)
  const glow = new THREE.PointLight(0x38d6ff, 0.7, 16)
  glow.position.set(1.2, 3.4, -4.5)
  scene.add(glow)
}

const SKY_KEYS = [
  { h: 0, top: '#03060d', bottom: '#0a1626' },
  { h: 5, top: '#08152a', bottom: '#22344f' },
  { h: 6.5, top: '#173a5f', bottom: '#f39a5a' },
  { h: 8, top: '#2a6fa5', bottom: '#a9d8f5' },
  { h: 12, top: '#1c67a8', bottom: '#c7e8ff' },
  { h: 16.5, top: '#2a6496', bottom: '#f0c08a' },
  { h: 18, top: '#1b365a', bottom: '#f07a45' },
  { h: 19.5, top: '#081326', bottom: '#1a2c45' },
  { h: 24, top: '#03060d', bottom: '#0a1626' },
]

function skyPair(hour) {
  let a = SKY_KEYS[0]
  let b = SKY_KEYS[SKY_KEYS.length - 1]
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (hour >= SKY_KEYS[i].h && hour <= SKY_KEYS[i + 1].h) {
      a = SKY_KEYS[i]
      b = SKY_KEYS[i + 1]
      break
    }
  }
  const t = (hour - a.h) / Math.max(1e-3, b.h - a.h)
  return [new THREE.Color(a.top).lerp(new THREE.Color(b.top), t), new THREE.Color(a.bottom).lerp(new THREE.Color(b.bottom), t)]
}

const TONE_OVERCAST = { sunny: 0.04, cloudy: 0.16, rainy: 0.45, storm: 0.6, snowy: 0.35, fog: 0.5 }

function applyEnvironment() {
  if (!scene) return
  const hour = props.focus.hour
  const m = weatherMeta(props.focus.code)
  const overcast = TONE_OVERCAST[m.tone] ?? 0.3
  const night = hour < 6.2 || hour > 18.8

  let [top, bottom] = skyPair(hour)
  if (overcast > 0.05) {
    const grayTop = new THREE.Color(night ? '#101b2a' : '#2a3d50')
    const grayBottom = new THREE.Color(night ? '#1b2a3c' : '#4f6377')
    top = top.lerp(grayTop, overcast)
    bottom = bottom.lerp(grayBottom, overcast)
  }
  paintSky(top, bottom)

  const ang = ((hour - 6) / 12) * Math.PI
  const sunX = Math.cos(ang) * 120
  const sunY = Math.sin(ang) * 85
  const sunZ = -35
  sunMesh.position.set(sunX, sunY, sunZ)
  sunGlow.position.copy(sunMesh.position)
  sunMesh.visible = sunY > -12
  sunGlow.visible = sunY > -8
  sunGlow.material.opacity = Math.max(0, Math.min(0.85, sunY / 60)) * (1 - overcast * 0.6)

  const mang = ang + Math.PI
  const moonX = Math.cos(mang) * 120
  const moonY = Math.sin(mang) * 85
  const moonZ = -45
  moonMesh.position.set(moonX, moonY, moonZ)
  moonGlow.position.copy(moonMesh.position)
  moonMesh.visible = moonY > -10
  moonGlow.visible = moonY > -6
  moonGlow.material.opacity = Math.max(0, Math.min(0.5, moonY / 70)) * (1 - overcast * 0.5)

  if (sunY > 0) {
    sunLight.position.set(sunX, sunY, sunZ)
    const alt = sunY / 85
    sunLight.color.set(alt < 0.32 ? 0xffb070 : 0xfff2d6)
    sunLight.intensity = 0.25 + alt * 1.35
  } else {
    sunLight.position.set(moonX, moonY, moonZ)
    sunLight.color.set(0x9fb8ff)
    sunLight.intensity = 0.28
  }

  hemi.intensity = night ? 0.22 : 0.85 + (1 - overcast) * 0.2
  hemi.color.set(night ? 0x2a4466 : 0xbcd9ff)
  ambient.intensity = night ? 0.24 : 0.55

  starMat.opacity = night ? 0.85 * (1 - overcast * 0.85) : 0
  stars.visible = starMat.opacity > 0.02

  for (const mat of cityMats) mat.emissiveIntensity = night ? 1.15 : 0.05
  for (const mat of ledMats) mat.opacity = night ? 0.95 : 0.3

  const cloudOpacity = {
    sunny: 0.12,
    cloudy: 0.55,
    rainy: 0.92,
    storm: 1,
    snowy: 0.8,
    fog: 0.85,
  }[m.tone] ?? 0.4

  for (const s of cloudSprites) {
    s.material.opacity = cloudOpacity * (0.55 + Math.random() * 0.1)
    if (m.tone === 'rainy' || m.tone === 'storm') s.material.color.set(0x8fa4b8)
    else if (night) s.material.color.set(0x8fa8c8)
    else s.material.color.set(0xdcecff)
  }
  cloudSpeed = 0.35 + props.focus.wind * 0.22

  const rainy = m.tone === 'rainy' || m.tone === 'storm'
  const snowy = m.tone === 'snowy'
  rain.visible = rainy
  rain.material.opacity = m.tone === 'storm' ? 0.7 : 0.5
  snow.visible = snowy
  puddleGroup.visible = rainy
  floorMat.roughness = rainy ? 0.32 : 0.82
  floorMat.metalness = rainy ? 0.5 : 0.12
  floorMat.color.set(rainy ? 0x6f8298 : 0x8fa4bb)

  const fogDensity = { sunny: 0.003, cloudy: 0.0045, rainy: 0.008, storm: 0.009, fog: 0.02, snowy: 0.011 }[m.tone] ?? 0.005
  scene.fog.color.copy(bottom).multiplyScalar(night ? 0.8 : 1)
  scene.fog.density = fogDensity

  windsock.rotation.y = THREE.MathUtils.degToRad(props.focus.windDir + 180)
  billboardGlowMat.opacity = night ? 0.55 : 0.3
  drawBillboard()
}

function resize() {
  if (!renderer || !host.value) return
  const w = host.value.clientWidth || 960
  const h = host.value.clientHeight || 340
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}

function animate() {
  raf = requestAnimationFrame(animate)
  const now = performance.now()
  const dt = Math.min((now - lastTime) / 1000, 0.06)
  const t = (now - startTime) / 1000
  lastTime = now

  for (const s of cloudSprites) {
    s.position.x += cloudSpeed * dt * (0.5 + (s.scale.x % 1))
    if (s.position.x > 100) s.position.x = -100
  }

  if (rain.visible) {
    const { data, positions } = rain.userData
    const tilt = props.focus.wind * 0.045
    for (let i = 0; i < data.length; i++) {
      const d = data[i]
      d.y -= (18 + props.focus.wind * 1.2) * dt
      if (d.y < -6) {
        d.y = 30 + Math.random() * 8
        d.x = (Math.random() - 0.5) * 36
        d.z = (Math.random() - 0.5) * 30
      }
      const o = i * 6
      positions[o] = d.x
      positions[o + 1] = d.y
      positions[o + 2] = d.z
      positions[o + 3] = d.x + tilt
      positions[o + 4] = d.y - d.len
      positions[o + 5] = d.z
    }
    rain.geometry.attributes.position.needsUpdate = true
  }

  if (snow.visible) {
    const { data, positions } = snow.userData
    for (let i = 0; i < data.length; i++) {
      const d = data[i]
      d.y -= (1.3 + props.focus.wind * 0.06) * dt
      if (d.y < -2) {
        d.y = 26 + Math.random() * 6
        d.x = (Math.random() - 0.5) * 34
        d.z = (Math.random() - 0.5) * 28
      }
      positions[i * 3] = d.x + Math.sin(t * 0.8 + d.phase) * 0.35
      positions[i * 3 + 1] = d.y
      positions[i * 3 + 2] = d.z
    }
    snow.geometry.attributes.position.needsUpdate = true
  }

  for (const f of fans) f.rotation.y += dt * 9

  const night = props.focus.hour < 6.2 || props.focus.hour > 18.8
  beaconMat.emissiveIntensity = night ? 0.4 + 0.9 * Math.abs(Math.sin(t * 2.2)) : 0.15
  beaconLight.intensity = night ? 0.4 + 1.2 * Math.abs(Math.sin(t * 2.2)) : 0

  windsock.rotation.z = Math.sin(t * 3.2) * 0.06

  controls.update()
  renderer.render(scene, camera)
}

function init() {
  renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.toneMappingExposure = 1.0

  scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x0a1a2e, 0.005)
  scene.background = new THREE.Color(0x030811)

  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500)
  camera.position.set(10, 6.5, 14)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 3, 0)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.enablePan = false
  controls.minDistance = 10
  controls.maxDistance = 30
  controls.minPolarAngle = 0.5
  controls.maxPolarAngle = 1.47
  controls.update()

  buildSky()
  buildStars()
  buildSunMoon()
  buildCity()
  buildRooftop()
  buildBillboard()
  buildClouds()
  buildRain()
  buildSnow()
  buildPuddles()
  buildLights()

  applyEnvironment()
  resize()
  resizeObs = new ResizeObserver(resize)
  resizeObs.observe(host.value)

  lastTime = performance.now()
  startTime = lastTime
  animate()
}

onMounted(init)

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf)
  if (resizeObs) resizeObs.disconnect()
  if (controls) controls.dispose()
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const m of mats) {
          for (const k of Object.keys(m)) {
            const v = m[k]
            if (v && v.isTexture) v.dispose()
          }
          m.dispose()
        }
      }
    })
  }
  if (renderer) renderer.dispose()
})

watch(
  () => [
    props.focus.hour,
    props.focus.code,
    props.focus.wind,
    props.focus.windDir,
    props.focus.temp,
    props.focus.feels,
    props.focus.humidity,
    props.focus.pop,
    props.focus.visibility,
    props.unit,
  ],
  () => applyEnvironment()
)
</script>

<style scoped>
.rooftop {
  position: relative;
  height: 100%;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
  background: #050b14;
}
.roof-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(2, 8, 16, 0.86) 0%, rgba(2, 8, 16, 0.5) 34%, rgba(2, 8, 16, 0) 62%),
    linear-gradient(0deg, rgba(2, 8, 16, 0.55), transparent 32%);
}
.hero {
  position: absolute;
  left: 34px;
  top: 22px;
  bottom: 18px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 7px;
  pointer-events: none;
}
.tag {
  font-size: 14px;
  letter-spacing: 3px;
  color: #9fd4f2;
}
.temp {
  font-size: 108px;
  line-height: 0.95;
  color: #fff;
  text-shadow: 0 0 34px rgba(120, 220, 255, 0.5);
  letter-spacing: -2px;
}
.temp span {
  font-size: 30px;
  margin-left: 8px;
  color: var(--cyan);
  letter-spacing: 0;
  text-shadow: none;
}
.cond {
  font-size: 22px;
  color: #e2f4ff;
  display: flex;
  align-items: baseline;
  gap: 14px;
}
.cond em {
  font-style: normal;
  font-size: 14px;
  color: #9fc6e6;
}
.range {
  font-size: 14px;
  color: var(--muted);
}
.range b {
  color: #d9ecff;
  font-weight: 600;
}
.range span {
  margin: 0 10px;
  opacity: 0.5;
}
.chips {
  display: flex;
  gap: 9px;
  margin-top: 3px;
}
.chips span {
  font-size: 12px;
  color: #bfe3ff;
  padding: 4px 11px;
  border: 1px solid rgba(56, 214, 255, 0.28);
  border-radius: 999px;
  background: rgba(20, 70, 120, 0.4);
}
.env-hud {
  position: absolute;
  right: 16px;
  bottom: 10px;
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  color: rgba(191, 227, 255, 0.85);
  letter-spacing: 0.5px;
  pointer-events: none;
}
.env-hud i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}
.roof-updated {
  position: absolute;
  right: 16px;
  top: 10px;
  font-size: 11px;
  color: rgba(159, 198, 230, 0.7);
  letter-spacing: 1px;
  pointer-events: none;
}
</style>










