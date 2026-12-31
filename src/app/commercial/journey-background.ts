import { GRATITUDE_TUNNEL_FRAGMENT_SHADER } from '../components/home-scroll-experience/shaders/gratitude-low-tech-tunnel.shader';

// One lazily acquired context for the transition to Gratitude, including
// non-shader project pages. Keep the original scene alive on the way back.
export function journeyBackground() {
  const canvas = document.createElement('canvas');
  canvas.className = 'journey-background';
  canvas.setAttribute('aria-hidden', 'true');
  let draw: ((t: number) => void) | undefined;
  let frame = 0,
    previous = 0,
    time = 0,
    drift = 0;
  function create() {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
    if (!gl) return;
    const program = gl.createProgram();
    if (!program) return;
    for (const [kind, src] of [
      [gl.VERTEX_SHADER, 'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}'],
      [gl.FRAGMENT_SHADER, GRATITUDE_TUNNEL_FRAGMENT_SHADER],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) return;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(program, 'uFullViewport'), 1);
    const resolution = gl.getUniformLocation(program, 'iResolution'),
      clock = gl.getUniformLocation(program, 'iTime');
    return (t: number) => {
      const scale = Math.min(1, Math.sqrt(670000 / (innerWidth * innerHeight)));
      const w = Math.round(innerWidth * scale),
        h = Math.round(innerHeight * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform3f(resolution, w, h, 1);
      gl.uniform1f(clock, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  const idle = (now: number) => {
    if (!canvas.isConnected) return;
    if (now - previous > 48) {
      previous = now;
      drift += 0.0017;
      draw?.(time + drift);
    }
    frame = requestAnimationFrame(idle);
  };
  return (p: number, kind: string, passage = 0) => {
    cancelAnimationFrame(frame);
    if (!p) {
      drift = 0;
      canvas.remove();
      return;
    }

    const panel = document.querySelector(
      kind === 'pricing' ? 'bretta-pricing dialog' : 'bretta-contact-dialog dialog',
    );
    if (!panel) return;
    const closing = passage === -1 ? document.querySelector('bretta-work #pricing') : null;
    canvas.classList.toggle('closing-background', !!closing);
    if (closing) closing.prepend(canvas);
    else if (canvas.nextElementSibling !== panel) panel.before(canvas);
    canvas.style.opacity = String(Math.min(1, p * 3.3));
    draw ??= create();
    time = passage ? 8.05 + passage * 0.42 : 6.8 + p * 1.25;
    draw?.(time + drift);
    // Scroll updates replace the pending idle frame, so a pause never freezes the shader.
    if (draw) {
      previous = performance.now();
      frame = requestAnimationFrame(idle);
    }
  };
}
