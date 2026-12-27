const FRAGMENT = `#version 300 es
precision highp float; uniform float seed; out vec4 c;
void main() {
  vec2 p = (gl_FragCoord.xy / vec2(1920., 1080.) - .5) * 3.; vec2 z = p; float s = seed * .001;
  for (int i = 0; i < 220; i++) { z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) * .7 + sin(p.yx * 3. + s); s += dot(z, z) * .0001; }
  c = vec4(fract(z), s, 1.);
}`
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`

export async function gpuScore(ms = 2500): Promise<number | null> {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 })
  const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance', antialias: false })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const seed = gl.getUniformLocation(program, 'seed')
  const pixel = new Uint8Array(4)
  const pass = (n: number) => { gl.uniform1f(seed, n); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) }
  pass(0)
  const start = performance.now()
  let n = 0
  while (performance.now() - start < ms) {
    for (let i = 0; i < 4 && performance.now() - start < ms; i++) pass(++n)
    await new Promise((r) => setTimeout(r))
  }
  const score = Math.round((n / (performance.now() - start)) * 10000)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return score
}
