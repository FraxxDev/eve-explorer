/** Livello WebGL della mappa: stelle e gate. */
import { t } from '../../lib/i18n/index.ts';
import type { StarGraph } from '../../lib/domain/graph.ts';
import type { Dot } from './view.svelte.ts';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
}

const VERTEX = `#version 300 es
uniform vec2 center, viewport; uniform float zoom, ratio;
in vec2 position; in vec3 color; in float size; out vec3 tint;
void main() {
  vec2 p = (position - center) * zoom * 2.0 / viewport;
  gl_Position = vec4(p, 0.0, 1.0);
  gl_PointSize = size * ratio * clamp(0.55 + zoom * 0.3, 0.6, 2.6) * 2.0;
  tint = color;
}`;
const POINT_FRAGMENT = `#version 300 es
precision mediump float; in vec3 tint; out vec4 pixel;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.55, 0.4, d);
  float glow = pow(max(0.0, 1.0 - d), 2.0) * 0.55;
  pixel = vec4(mix(tint, vec3(1.0), core * 0.25) , 1.0) * max(core, glow);
}`;
const LINE_FRAGMENT = `#version 300 es
precision mediump float; in vec3 tint; uniform float alpha; out vec4 pixel;
void main() { pixel = vec4(tint * alpha, alpha); }`;

const parser = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
const rgbCache = new Map<string, [number, number, number]>();
function rgb(color: string): [number, number, number] {
  let value = rgbCache.get(color);
  if (!value) {
    parser.fillStyle = color;
    parser.fillRect(0, 0, 1, 1);
    const [r, g, b] = parser.getImageData(0, 0, 1, 1).data;
    rgbCache.set(color, (value = [r / 255, g / 255, b / 255]));
  }
  return value;
}

export class StarLayer {
  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private readonly programs: { points: WebGLProgram; lines: WebGLProgram };
  private readonly pointArray: WebGLVertexArrayObject;
  private readonly lineArray: WebGLVertexArrayObject;
  private readonly pointColors: WebGLBuffer;
  private readonly gateCount: number;
  private readonly systemCount: number;

  constructor(canvas: HTMLCanvasElement, graph: StarGraph) {
    const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error(t.explore.map.noWebgl);
    this.canvas = canvas;
    this.gl = gl;
    this.gateCount = graph.gates.length;
    this.systemCount = graph.systems.length;
    const compile = (fragment: string) => {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      ['position', 'color', 'size'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? t.explore.map.webglError);
      return program;
    };
    this.programs = { points: compile(POINT_FRAGMENT), lines: compile(LINE_FRAGMENT) };

    const buffer = (data: Float32Array) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    const attribute = (index: number, size: number, stride: number, offset: number) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
    };

    this.pointArray = gl.createVertexArray();
    gl.bindVertexArray(this.pointArray);
    buffer(new Float32Array(graph.systems.flatMap((s) => [s.x, s.y])));
    attribute(0, 2, 2, 0);
    this.pointColors = buffer(new Float32Array(graph.systems.length * 4));
    attribute(1, 3, 4, 0);
    attribute(2, 1, 4, 3);

    const lines = graph.gates.flatMap(([a, b]) => {
      const [p, q] = [graph.systems[a], graph.systems[b]];
      const tint = p.region === q.region ? [0.33, 0.42, 0.46] : [0.42, 0.29, 0.44];
      return [p.x, p.y, ...tint, q.x, q.y, ...tint];
    });
    this.lineArray = gl.createVertexArray();
    gl.bindVertexArray(this.lineArray);
    buffer(new Float32Array(lines));
    attribute(0, 2, 5, 0);
    attribute(1, 3, 5, 2);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  setDots(dots: Dot[]): void {
    const data = new Float32Array(dots.length * 4);
    dots.forEach((d, i) => data.set([...rgb(d.color), d.size], i * 4));
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.pointColors);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.DYNAMIC_DRAW);
  }

  destroy(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  draw(camera: Camera): void {
    const { gl } = this;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const use = (program: WebGLProgram) => {
      gl.useProgram(program);
      const at = (name: string) => gl.getUniformLocation(program, name);
      gl.uniform2f(at('center'), camera.x, camera.y);
      gl.uniform2f(at('viewport'), camera.width, camera.height);
      gl.uniform1f(at('zoom'), camera.zoom);
      gl.uniform1f(at('ratio'), this.canvas.width / camera.width);
      gl.uniform1f(at('alpha'), Math.min(0.75, 0.22 + camera.zoom * 0.13));
    };
    use(this.programs.lines);
    gl.bindVertexArray(this.lineArray);
    gl.drawArrays(gl.LINES, 0, this.gateCount * 2);
    use(this.programs.points);
    gl.bindVertexArray(this.pointArray);
    gl.drawArrays(gl.POINTS, 0, this.systemCount);
  }
}
