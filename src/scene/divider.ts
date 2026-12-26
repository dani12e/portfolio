import {
  AlwaysStencilFunc,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  EqualStencilFunc,
  Material,
  Mesh,
  Points,
  ReplaceStencilOp,
  Scene,
  ShaderMaterial,
  type Camera,
  type WebGLRenderer,
} from 'three';
import { mix } from './math';
import { screenVertexShader } from './shaders/common';

/** The slanted line between two worlds, in pixels from the left. */
export interface DividerLine {
  top: number;
  bottom: number;
}

/** Where the line is after crossing `progress` of the screen, from right to left. */
export function dividerAt(progress: number, width: number, height: number): DividerLine {
  const lean = height * 0.3;
  const x = mix(width + lean / 2, -lean / 2, progress);
  return { top: x + lean / 2, bottom: x - lean / 2 };
}

/** Clip paths that cut the text on both sides along the same line as the 3D scene. */
export function dividerClipPaths({ top, bottom }: DividerLine, width: number, height: number) {
  const [right, floor] = [width + 1, height + 1];
  return {
    from: `polygon(-1px -1px, ${top}px -1px, ${bottom}px ${floor}px, -1px ${floor}px)`,
    to: `polygon(${top}px -1px, ${right}px -1px, ${right}px ${floor}px, ${bottom}px ${floor}px)`,
  };
}

/**
 * Splits the screen with the stencil buffer. Worlds are numbered, and each paints only where the
 * stencil holds 0 (even worlds) or 1 (odd worlds).
 */
export class Divider {
  private readonly scene = new Scene();
  private readonly corners = new BufferAttribute(new Float32Array(12), 3);

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.corners);
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    const mask = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: screenVertexShader,
        fragmentShader: 'void main() { gl_FragColor = vec4(0.); }',
        colorWrite: false,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        stencilWrite: true,
        stencilRef: 1,
        stencilFunc: AlwaysStencilFunc,
        stencilZPass: ReplaceStencilOp,
      }),
    );
    mask.frustumCulled = false;
    this.scene.add(mask);
  }

  static assign(scene: Scene, worldIndex: number) {
    scene.traverse((object) => {
      if (!(object instanceof Mesh || object instanceof Points)) return;
      const material = object.material as Material;
      material.stencilWrite = true;
      material.stencilFunc = EqualStencilFunc;
      material.stencilRef = worldIndex % 2;
    });
  }

  /** Marks the part of the screen that belongs to the odd world of the two. */
  split(
    renderer: WebGLRenderer,
    camera: Camera,
    line: DividerLine,
    width: number,
    oddIsRight: boolean,
  ) {
    const toClip = (pixels: number) => (pixels / width) * 2 - 1;
    const edge = oddIsRight ? 9 : -9;
    this.mark(renderer, camera, [toClip(line.top), toClip(line.bottom), edge]);
  }

  fill(renderer: WebGLRenderer, camera: Camera) {
    this.mark(renderer, camera, [-9, -9, 9]);
  }

  private mark(
    renderer: WebGLRenderer,
    camera: Camera,
    [top, bottom, edge]: [number, number, number],
  ) {
    this.corners.setXYZ(0, top, 1, 0);
    this.corners.setXYZ(1, bottom, -1, 0);
    this.corners.setXYZ(2, edge, 1, 0);
    this.corners.setXYZ(3, edge, -1, 0);
    this.corners.needsUpdate = true;
    renderer.render(this.scene, camera);
  }
}
