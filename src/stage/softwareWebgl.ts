import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

/**
 * Menjadwalkan frame berikutnya setelah GPU/SwiftShader selesai menggambar
 * agar thread utama browser tidak macet saat software rendering.
 */
export function scheduleAfterDraw(
  gl: THREE.WebGLRenderer,
  callback: () => void,
  delayMs = 80
): number {
  const ctx = gl.getContext() as WebGL2RenderingContext | WebGLRenderingContext;
  if ('fenceSync' in ctx && typeof ctx.fenceSync === 'function') {
    const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
    ctx.flush();
    let timerId = 0;
    const poll = () => {
      if (!sync) {
        timerId = window.setTimeout(callback, delayMs);
        return;
      }
      const status = ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
      if (status === ctx.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        ctx.deleteSync(sync);
        timerId = window.setTimeout(callback, delayMs);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return timerId;
  }
  return window.setTimeout(callback, delayMs);
}
