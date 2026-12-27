/** Coordina i livelli della mappa: camera, stelle (WebGL) e sovrapposizione 2D. */
import type { StarGraph } from '../../lib/domain/graph.ts';
import { MapCamera } from './map-camera.ts';
import { OverlayLayer, type Scene } from './map-overlay.ts';
import { StarLayer } from './map-stars.ts';
import type { Dot } from './view.svelte.ts';

export class MapRenderer {
  readonly camera: MapCamera;
  private readonly overlay: OverlayLayer;
  private readonly stars?: StarLayer;
  private readonly canvases: HTMLCanvasElement[];
  private dots: Dot[] = [];
  private frameId = 0;

  constructor(glCanvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, graph: StarGraph) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.canvases = [glCanvas, overlayCanvas];
    this.camera = new MapCamera(graph, calm);
    this.overlay = new OverlayLayer(overlayCanvas, graph, calm);
    try {
      this.stars = new StarLayer(glCanvas, graph);
    } catch {
      // Senza WebGL la mappa si disegna tutta in 2D.
    }
    this.frameId = requestAnimationFrame(this.loop);
  }

  set scene(scene: Scene) {
    this.overlay.scene = scene;
  }

  setDots(dots: Dot[]): void {
    this.dots = dots;
    this.stars?.setDots(dots);
  }

  pulse(index: number): void {
    this.overlay.pulse(index);
  }

  resize(width: number, height: number): void {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.camera.width = width;
    this.camera.height = height;
    for (const canvas of this.canvases) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
  }

  destroy(): void {
    cancelAnimationFrame(this.frameId);
    this.stars?.destroy();
  }

  private readonly loop = (now: number): void => {
    this.camera.advance(now);
    this.stars?.draw(this.camera);
    this.overlay.draw(now, this.camera, this.stars ? undefined : this.dots);
    this.frameId = requestAnimationFrame(this.loop);
  };
}
