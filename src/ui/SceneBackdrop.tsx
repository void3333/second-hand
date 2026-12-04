import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../store/settings'
import { softScene } from './format'
import type { Tier } from '../store/settings'

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; v_uv.y = 1.0 - v_uv.y; gl_Position = vec4(a_pos, 0.0, 1.0); }
`

/**
 * Scene shader: cover-fit, warm lamp flicker on bright areas, drifting dust motes, a tint that
 * changes over the year (u_day 0..1), vignette and faint scanlines. Cheap on purpose:
 * it runs at reduced resolution and the canvas is upscaled with hard pixels (PS1 look).
 */
const FRAG = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_img;
uniform float u_time;
uniform float u_day;
uniform float u_motion;
varying vec2 v_uv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  float rs = u_res.x / u_res.y;
  float ri = u_img.x / u_img.y;
  vec2 s = rs > ri ? vec2(1.0, ri / rs) : vec2(rs / ri, 1.0);
  vec2 uv = (v_uv - 0.5) * s + 0.5;
  vec3 c = texture2D(u_tex, uv).rgb;

  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float lamp = smoothstep(0.62, 0.95, lum);
  c *= 1.0 + u_motion * lamp * (0.05 * sin(u_time * 7.0) + 0.03 * sin(u_time * 13.0 + 1.7));

  c *= mix(vec3(0.95, 0.97, 1.03), vec3(1.06, 1.0, 0.92), u_day);

  vec2 g = v_uv * vec2(rs, 1.0) * 26.0 + vec2(u_time * 0.12, -u_time * 0.07) * u_motion;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash(id);
  float mote = step(0.982, h) * smoothstep(0.14, 0.0, length(f)) * (0.55 + 0.45 * sin(u_time * 1.3 * u_motion + h * 40.0));
  c += mote * vec3(1.0, 0.9, 0.7) * 0.32;

  c *= mix(0.55, 1.0, smoothstep(0.95, 0.35, distance(v_uv, vec2(0.5))));
  c *= 0.97 + 0.03 * sin(gl_FragCoord.y * 3.14159);
  gl_FragColor = vec4(c, 1.0);
}
`

/** Fraction of the CSS size the shader renders at. Smaller = faster and chunkier. */
const SCALE: Readonly<Record<Tier, number>> = { low: 0, medium: 0.5, high: 0.75 }
const ANIM_FPS = 24

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type)
  if (!sh) return null
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null
}

interface Props {
  /** Scene image URL (also the CSS fallback). */
  readonly src: string
  /** 0 (September) .. 1 (December). */
  readonly day?: number
  /** Cover the whole window instead of the parent. */
  readonly fixed?: boolean
  /** Use the pre-blurred copy of the scene, so it does not fight with the interface on top of it. */
  readonly soft?: boolean
  /** Drawn on top of the scene (light tint, etc.), still behind the interface. */
  readonly children?: React.ReactNode
}

/** Draws the scene through a small WebGL shader on medium/high; a plain CSS image otherwise. */
export function SceneBackdrop({ src: original, day = 0, fixed = false, soft = false, children }: Props) {
  const src = soft ? softScene(original) : original
  const tier = useSettings((s) => s.tier)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dayRef = useRef(day)
  const redraw = useRef<(() => void) | null>(null)
  const [failed, setFailed] = useState(false)
  const useShader = tier !== 'low' && !failed

  useEffect(() => {
    dayRef.current = day
    redraw.current?.()
  }, [day])

  useEffect(() => {
    const el = canvas.current
    if (!useShader || !el) return
    const gl = el.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
    if (!gl) {
      setFailed(true)
      return
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
    const prog = gl.createProgram()
    if (!vs || !fs || !prog) {
      setFailed(true)
      return
    }
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFailed(true)
      return
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'a_pos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u = (n: string) => gl.getUniformLocation(prog, n)

    const tex = gl.createTexture()
    const img = new Image()
    let ready = false
    let raf = 0
    let last = 0
    const motion = tier === 'high' && !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

    const size = () => {
      const scale = SCALE[tier]
      const w = Math.max(64, Math.round(el.clientWidth * scale))
      const h = Math.max(36, Math.round(el.clientHeight * scale))
      if (el.width !== w || el.height !== h) {
        el.width = w
        el.height = h
      }
      gl.viewport(0, 0, w, h)
    }

    const draw = (time: number) => {
      if (!ready) return
      size()
      gl.uniform2f(u('u_res'), el.width, el.height)
      gl.uniform2f(u('u_img'), img.naturalWidth, img.naturalHeight)
      gl.uniform1f(u('u_time'), time / 1000)
      gl.uniform1f(u('u_day'), dayRef.current)
      gl.uniform1f(u('u_motion'), motion ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || now - last < 1000 / ANIM_FPS) return
      last = now
      draw(now)
    }

    redraw.current = () => draw(performance.now())
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      ready = true
      draw(performance.now())
      el.dataset.ready = '1'
      if (motion) raf = requestAnimationFrame(loop)
    }
    img.onerror = () => setFailed(true)
    img.src = src

    const onResize = () => draw(performance.now())
    const onLost = (ev: Event) => {
      ev.preventDefault()
      setFailed(true)
    }
    window.addEventListener('resize', onResize)
    el.addEventListener('webglcontextlost', onLost)
    return () => {
      cancelAnimationFrame(raf)
      redraw.current = null
      window.removeEventListener('resize', onResize)
      el.removeEventListener('webglcontextlost', onLost)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [src, tier, useShader])

  return (
    <div className={`backdrop${fixed ? ' backdrop--fixed' : ''}`} style={{ backgroundImage: `url(${src})` }} aria-hidden="true">
      {useShader && <canvas ref={canvas} className="backdrop__canvas" />}
      {children}
    </div>
  )
}
