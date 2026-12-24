import vertexShader from "./splat.vert?raw";
import fragmentShader from "./splat.frag?raw";
import framing from "./framing.json";

// Sushi V2 stores the original scan first, then the finer fur and texture splats.
const baseCount = 341896;
const totalCount = 1054961;
const textureWidth = 4096; // Two RGBA32UI texels per splat, as in splat.vert.
const rows = Math.ceil(totalCount * 2 / textureWidth);

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function smooth(value: number) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

// Interpolate the scan's framing offsets, sampled every ten degrees.
function center(azimuth: number, elevation: number) {
  const x = clamp((5 - azimuth) / 10, 0, 20.99999);
  const y = clamp((elevation - 10) / 10, 0, 5.99999);
  const i = Math.floor(y), j = Math.floor(x);
  const a = x - j, b = y - i;
  return [0, 1].map(d =>
    (framing[i][j][d] * (1 - a) + framing[i][j + 1][d] * a) * (1 - b) +
    (framing[i + 1][j][d] * (1 - a) + framing[i + 1][j + 1][d] * a) * b
  );
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)!);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)!);
  gl.useProgram(program);
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of ["ex", "ey", "ez", "eye", "f", "size", "offset"]) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return uniforms;
}

function getContext(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) throw Error("WebGL 2 is unavailable");
  return gl;
}

export function createRenderer(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const gl = getContext(canvas);
  signal.addEventListener("abort", () => gl.getExtension("WEBGL_lose_context")?.loseContext());
  const uniform = createProgram(gl);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0.169, 0.188, 0.196, 1);

  const data = new Uint8Array(textureWidth * rows * 16);
  const xyz = new Float32Array(data.buffer);
  const ids = new Uint32Array(totalCount);
  const keys = new Uint16Array(totalCount);
  const bins = new Uint32Array(65536);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, ids.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 4, 0);
  gl.vertexAttribDivisor(0, 1);

  let loaded = 0;
  async function load(layer: "base" | "detail") {
    const response = await fetch(`/sushi/${layer}.bin`, { signal });
    if (!response.ok || !response.body) throw Error("Could not load Sushi");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const packed = new Uint8Array(await new Response(stream).arrayBuffer());
    signal.throwIfAborted();
    const count = layer === "base" ? baseCount : totalCount - baseCount;
    if (packed.length !== count * 28) throw Error("Incomplete splat data");
    // Each file groups the same byte of each splat together for gzip compression.
    // Restore XYZ, RGBA and six half-float covariance terms, leaving 4 bytes of padding.
    for (let b = 0; b < 28; b++) {
      for (let i = 0, dst = loaded * 32 + b; i < count; i++, dst += 32) {
        data[dst] = packed[b * count + i];
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, textureWidth, rows, 0, gl.RGBA_INTEGER,
      gl.UNSIGNED_INT, new Uint32Array(data.buffer));
    if (gl.getError() !== gl.NO_ERROR) throw Error("Could not upload splat texture");
    loaded += count;
  }

  // Transparent splats blend back to front. Zoom alone doesn't change their order.
  let lastDirection: number[] = [];
  let lastCount = 0;
  function sort(direction: number[], count: number) {
    if (count === lastCount && direction.every((v, i) => v === lastDirection[i])) return;
    lastCount = count;
    lastDirection = direction;
    const [x, y, z] = direction.map(v => v * 100000);
    bins.fill(0);
    for (let j = 0, i = 0; j < count; j++, i += 8) {
      const depth = xyz[i] * x + xyz[i + 1] * y + xyz[i + 2] * z + 32768;
      const key = clamp(depth | 0, 0, 65535);
      keys[j] = key;
      bins[key]++;
    }
    let offset = 0;
    for (let j = bins.length - 1; j >= 0; j--) {
      const size = bins[j];
      bins[j] = offset;
      offset += size;
    }
    for (let j = 0; j < count; j++) ids[bins[keys[j]]++] = j;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ids, 0, count);
  }

  function draw(angle: number, lift: number, zoom: number, dragging: boolean) {
    // Use the lighter scan during a drag, then resolve the full detail on release.
    const count = dragging ? baseCount : loaded;
    const h = clamp(Math.round(canvas.clientHeight * devicePixelRatio * 2), 720, dragging ? 900 : 2160);
    const w = Math.round(h * 1.5);
    if (canvas.height !== h || canvas.width !== w) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    // Follow the captured arc of the bed and gradually aim at Sushi's face as we zoom.
    const azimuth = 3.3 - angle * 199.3;
    const elevation = clamp(27 + 17 * smooth((angle - 0.28) / 0.54) + lift,
      11 + 12 * smooth((angle - 0.5) / 0.29), 64);
    const a = azimuth * Math.PI / 180, b = elevation * Math.PI / 180;
    const closeUp = smooth((zoom - 2.35) / 2.15);
    const target = [0.125 * closeUp, -0.091 * closeUp, 0.001 + 0.033 * closeUp];
    const ex = [Math.cos(a), Math.sin(a), 0];
    const ey = [Math.sin(a) * Math.sin(b), -Math.cos(a) * Math.sin(b), -Math.cos(b)];
    const ez = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)];
    const eye = target.map((v, i) => v - 0.99 * ez[i]);
    const shift = center(azimuth, elevation).map(v => v * (1 - closeUp) * zoom * h);

    sort(ez, count);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [name, value] of Object.entries({ ex, ey, ez, eye })) gl.uniform3fv(uniform[name], value);
    gl.uniform1f(uniform.f, h * 0.99 * zoom);
    gl.uniform2f(uniform.size, w, h);
    gl.uniform2f(uniform.offset, shift[0], shift[1]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  return { load, draw };
}
