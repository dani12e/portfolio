import {
  ACESFilmicToneMapping,
  Material,
  Mesh,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Points,
  Texture,
  WebGLRenderer,
} from 'three';
import type { Panel } from '../data/portfolio';
import { loadAssets, type SceneAssets } from './assets';
import { Divider, dividerAt, dividerClipPaths } from './divider';
import { createEnvironments } from './environment';
import { createHorses } from './horse/createHorses';
import { buildHorseLevels } from './horse/geometry';
import { installSoftShadows, type SceneClock } from './materials';
import { clamp, createRandom, ease, mix } from './math';
import { ProjectMotion } from './panelMotion';
import { Timeline, type Transition } from './timeline';
import { createWorldKit, type Framing, type World } from './worldKit';
import { worldBuilders } from './worlds';

/** Distance covered in one full stride, and in one second at the usual pace. */
const STRIDE_LENGTH = 46;
const GALLOP_SPEED = 54;
const ENTRANCE_SECONDS = 1.9;
const JUMP_SECONDS = 0.95;
/** How long after the last scroll the page settles on the nearest resting place. */
const SETTLE_DELAY = 420;
/** Average seconds per frame above which the picture is made simpler. */
const SLOW_FRAME = 0.026;
const FIELD_OF_VIEW = 30;
const HIDDEN = 'inset(100%)';

interface StageOptions {
  canvas: HTMLCanvasElement;
  main: HTMLElement;
  panels: Panel[];
  signal: AbortSignal;
}

export async function createStage({ signal, ...options }: StageOptions): Promise<Stage> {
  const assets = await loadAssets(signal);
  signal.throwIfAborted();
  return new Stage(options, assets);
}

/**
 * Draws the horse behind the page and keeps the text in step with it. Scrolling draws a line
 * across the screen, and the horse gallops through it into the next world.
 */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 4, 400);
  private readonly divider = new Divider();
  private readonly timeline: Timeline;
  private readonly worlds: World[];
  private readonly spotlight;
  private readonly clock: SceneClock = {
    uPh: { value: 0 },
    uTime: { value: 0 },
    uRun: { value: 0 },
    uThick: { value: 1 },
  };

  private readonly sections: HTMLElement[];
  private readonly panels: HTMLElement[];
  private readonly projects: (ProjectMotion | null)[];
  private readonly clipPaths: string[] = [];
  private sectionTops: number[] = [];

  private readonly listeners = new AbortController();
  private frameRequest = 0;
  private playing = false;
  private width = 0;
  private height = 0;
  private pixelRatio = 1.75;

  /** Where the scene is on the timeline. It follows the scroll with a little delay. */
  private position = 0;
  private seconds = 0;
  private distance = 8;
  /** Entrance and jump, 0 to 1. Both are over at 1. */
  private entrance = 1;
  private jump = 1;
  private sprint = 0;
  private lastFrame = 0;
  private lastScrollY = 0;
  private lastScrollTime = -Infinity;
  private readonly pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  private press: { x: number; scrollY: number; moves: number } | null = null;
  private turn = 0;
  private readonly frameTimes = { total: 0, count: 0 };

  constructor({ canvas, main, panels }: Omit<StageOptions, 'signal'>, assets: SceneAssets) {
    installSoftShadows();
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    const random = createRandom(11);
    const levels = buildHorseLevels(assets.horse);
    const kit = createWorldKit({
      maps: assets.maps,
      environments: createEnvironments(this.renderer, assets.light),
      horses: createHorses(levels, assets.maps, this.clock, random),
      clock: this.clock,
      random,
    });
    this.spotlight = kit.spotlight;
    this.worlds = panels.map((panel) => worldBuilders[panel.world](kit));
    this.worlds.forEach((world, index) => Divider.assign(world.scene, index));

    this.sections = [...main.querySelectorAll<HTMLElement>('section')];
    this.panels = [...main.querySelectorAll<HTMLElement>('[data-panel]')];
    this.projects = this.panels.map((panel) => ProjectMotion.from(panel));
    this.timeline = new Timeline(this.projects.map(Boolean));
  }

  /** Call once the page has its staged layout. With `playing` off, the horse stands still. */
  start(playing: boolean) {
    this.playing = playing;
    this.entrance = playing ? 0 : 1;
    this.measure();
    this.position = this.scrollPosition();
    this.listen();
    this.requestFrame();
    void this.warmUp();
  }

  play() {
    this.playing = true;
    this.entrance = 0;
    this.requestFrame();
  }

  dispose() {
    this.listeners.abort();
    cancelAnimationFrame(this.frameRequest);
    for (const world of this.worlds) disposeWorld(world);
    this.renderer.dispose();
  }

  /** Compiles the later worlds before they are needed, so the first scroll is smooth. */
  private async warmUp() {
    for (const { scene } of this.worlds) {
      await new Promise((resolve) => setTimeout(resolve, 60));
      if (this.listeners.signal.aborted) return;
      await this.renderer.compileAsync(scene, this.camera);
    }
  }

  // ---------- page ----------

  private readonly measure = () => {
    this.resize();
    const screen = { width: this.width, height: this.height };
    for (const project of this.projects) project?.measure(screen);
    this.sectionTops = this.sections.map((section) => section.offsetTop);
  };

  private resize() {
    this.width = innerWidth;
    this.height = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.pixelRatio));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  private scrollPosition(): number {
    const tops = this.sectionTops;
    const { last } = this.timeline;
    const pageEnd = document.documentElement.scrollHeight - this.height - 2;
    if (scrollY >= tops[last] || scrollY >= pageEnd) return last;
    const index = Math.max(
      0,
      tops.findLastIndex((top) => scrollY >= top),
    );
    return index + clamp((scrollY - tops[index]) / (tops[index + 1] - tops[index]), 0, 1);
  }

  private listen() {
    const { signal } = this.listeners;
    const remeasure = () => {
      if (signal.aborted) return;
      this.measure();
      this.requestFrame();
    };
    const onScroll = () => {
      this.lastScrollTime = performance.now();
      this.requestFrame();
    };
    addEventListener('scroll', onScroll, { passive: true, signal });
    addEventListener('resize', remeasure, { signal });
    void document.fonts.ready.then(remeasure);
    document.addEventListener('visibilitychange', this.requestFrame, { signal });
    document.addEventListener('focusin', this.showFocusedPanel, { signal });
    addEventListener('pointermove', this.onPointerMove, { signal });
    addEventListener('pointerdown', this.onPointerDown, { signal });
    addEventListener('pointerup', this.onPointerUp, { signal });
    addEventListener('pointercancel', () => (this.press = null), { signal });
  }

  /** Panels are fixed, so the browser can't scroll to a link inside one by itself. */
  private readonly showFocusedPanel = ({ target }: FocusEvent) => {
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    const index = this.panels.findIndex((panel) => panel.contains(target));
    if (index >= 0) scrollTo(0, this.sectionTops[index]);
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    this.pointer.x = (event.clientX / this.width) * 2 - 1;
    this.pointer.y = (event.clientY / this.height) * 2 - 1;
    if (this.press && event.pointerType === 'mouse') {
      this.turn += (event.clientX - this.press.x) * 0.006;
      this.press.x = event.clientX;
      this.press.moves += 1;
    }
  };

  private readonly onPointerDown = ({ target, clientX }: PointerEvent) => {
    if (target instanceof Element && target.closest('a, button')) return;
    this.press = { x: clientX, scrollY, moves: 0 };
  };

  /** A click or tap makes the horse jump. A drag or a scroll doesn't. */
  private readonly onPointerUp = () => {
    const { press } = this;
    this.press = null;
    if (!press || press.moves >= 4 || Math.abs(scrollY - press.scrollY) >= 4) return;
    if (this.playing && this.jump >= 1) this.jump = 0;
  };

  // ---------- time ----------

  private readonly requestFrame = () => {
    if (this.frameRequest || this.listeners.signal.aborted) return;
    this.lastFrame = performance.now();
    this.frameRequest = requestAnimationFrame(this.tick);
  };

  private readonly tick = (now: number) => {
    this.frameRequest = 0;
    const elapsed = Math.min(0.05, (now - this.lastFrame) / 1000 || 0.016);
    this.lastFrame = now;

    if (this.playing) {
      this.advance(elapsed, now);
      this.watchFrameRate(elapsed);
    } else {
      this.position = this.timeline.restingPlace(this.scrollPosition());
    }
    this.draw();

    if (this.playing && !document.hidden) this.frameRequest = requestAnimationFrame(this.tick);
  };

  private advance(elapsed: number, now: number) {
    const settled = now - this.lastScrollTime > SETTLE_DELAY;
    const scrolled = this.scrollPosition();
    const goal = settled ? this.timeline.restingPlace(scrolled) : scrolled;

    // The horse runs faster while the page scrolls, and slower through the air.
    const push = (Math.abs(scrollY - this.lastScrollY) / this.height) * 9;
    this.lastScrollY = scrollY;
    this.sprint = Math.max(this.sprint * Math.exp(-elapsed * 2), clamp(push, 0, 0.7));
    const { from, to, progress } = this.timeline.transitionAt(this.position);
    const pace = mix(this.worlds[from].framing.pace, this.worlds[to].framing.pace, progress);
    this.distance += elapsed * GALLOP_SPEED * (pace + this.sprint) * (this.jump < 1 ? 0.45 : 1);

    this.seconds += elapsed;
    this.entrance += elapsed / ENTRANCE_SECONDS;
    this.jump = Math.min(1, this.jump + elapsed / JUMP_SECONDS);

    this.position += (goal - this.position) * (1 - Math.exp(-elapsed * (settled ? 3.4 : 7)));
    if (Math.abs(goal - this.position) < 0.0005) this.position = goal;

    const { pointer } = this;
    const follow = 1 - Math.exp(-elapsed * 5);
    pointer.smoothX += (pointer.x - pointer.smoothX) * follow;
    pointer.smoothY += (pointer.y - pointer.smoothY) * follow;
  }

  /** On a slow device, lowers the resolution, and then lowers it once more if needed. */
  private watchFrameRate(elapsed: number) {
    if (this.entrance <= 1) return;
    const times = this.frameTimes;
    times.total += elapsed;
    times.count += 1;
    if (times.count < 60) return;
    const average = times.total / times.count;
    times.total = times.count = 0;
    if (average <= SLOW_FRAME || this.pixelRatio <= 0.8) return;

    this.pixelRatio = this.pixelRatio > 1.3 ? 1.1 : 0.75;
    for (const { sun } of this.worlds) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.map?.dispose();
      (sun.shadow as { map: unknown }).map = null;
    }
    this.resize();
  }

  // ---------- picture ----------

  private draw() {
    const { clock } = this;
    const transition = this.timeline.transitionAt(this.position);
    clock.uPh.value = (this.distance / STRIDE_LENGTH) % 1;
    clock.uRun.value = this.distance;
    clock.uTime.value = this.seconds;

    this.placeWorlds(transition);
    this.renderWorlds(transition);
    this.updateText(transition);
  }

  private placeWorlds({ from, to, progress }: Transition) {
    const { camera, pointer, width, height } = this;
    const upright = camera.aspect < 1;
    const current = this.worlds[from].framing;
    const next = this.worlds[to].framing;
    const blend = (key: keyof Framing) => mix(current[key], next[key], progress);

    const cameraDistance = upright ? 74 : clamp(112 / camera.aspect, 58, 84);
    camera.position.set(pointer.smoothX * 2, 2.5 - pointer.smoothY * 1.2, cameraDistance);
    camera.lookAt(0, 0, 0);
    const halfHeight = Math.tan((FIELD_OF_VIEW / 2) * (Math.PI / 180)) * cameraDistance;
    const halfWidth = halfHeight * camera.aspect;

    this.clock.uThick.value = upright ? 1.4 : 1;
    this.spotlight.value.set(
      upright ? 0 : blend('x'),
      upright ? blend('uprightY') : 0,
      width / height,
    );

    // On upright screens the horse makes room when the details open below it.
    const lift = upright ? ease(this.timeline.detailsAt(from, this.position)) * (1 - progress) : 0;
    const scale = upright
      ? blend('scale') *
        Math.min(1, halfWidth / 17) *
        blend('uprightScale') *
        (1 - lift * (height < 700 ? 0.3 : 0.14))
      : blend('scale');

    const entrance = 1 - (1 - clamp(this.entrance, 0, 1)) ** 3;
    const isJumping = this.jump < 1;
    const jumpHeight = isJumping ? Math.sin(this.jump * Math.PI) * 6.5 : 0;
    const jumpTilt = isJumping ? Math.cos(this.jump * Math.PI) * 0.3 : 0;

    for (const world of this.visibleWorlds({ from, to, progress })) {
      const { root, lead, mirror } = world;
      if (upright) {
        const y = halfHeight * (blend('uprightY') + lift * 0.2) - 8 * scale;
        root.position.set(halfWidth * blend('uprightX'), y, 0);
      } else {
        root.position.set(halfWidth * blend('x'), blend('y'), 0);
      }
      root.scale.setScalar(scale);
      root.rotation.set(
        blend('pitch') + pointer.smoothY * 0.05,
        blend('yaw') + pointer.smoothX * 0.2 + Math.sin(this.seconds * 0.3) * 0.07 + this.turn,
        0,
      );

      lead.position.set((entrance - 1) * 95, jumpHeight, 0);
      lead.rotation.z = jumpTilt;
      if (mirror) {
        mirror.position.set(lead.position.x, -jumpHeight, 0);
        mirror.rotation.z = -jumpTilt;
      }
      world.dustScale.value = this.renderer.getPixelRatio() * height * scale * 1.9;
      for (const update of world.onFrame) update(this.distance, this.seconds);
    }
  }

  private visibleWorlds({ from, to, progress }: Transition): World[] {
    if (progress === 0) return [this.worlds[from]];
    if (progress === 1) return [this.worlds[to]];
    return [this.worlds[from], this.worlds[to]];
  }

  private renderWorlds(transition: Transition) {
    const { renderer, camera, divider, width, height } = this;
    const { from, to, progress } = transition;
    const visible = this.visibleWorlds(transition);

    renderer.clear(true, true, true);
    if (visible.length === 2) {
      divider.split(renderer, camera, dividerAt(progress, width, height), width, to % 2 === 1);
    } else if ((progress === 1 ? to : from) % 2 === 1) {
      divider.fill(renderer, camera);
    }
    visible.forEach((world, index) => {
      if (index > 0) renderer.clearDepth();
      renderer.shadowMap.needsUpdate = true;
      renderer.render(world.scene, camera);
    });
  }

  private updateText({ from, to, progress }: Transition) {
    const { width, height } = this;
    this.projects.forEach((project, index) => {
      project?.apply(this.timeline.detailsAt(index, this.position));
    });

    const isSplit = progress > 0 && progress < 1;
    const split = isSplit
      ? dividerClipPaths(dividerAt(progress, width, height), width, height)
      : { from: 'none', to: 'none' };
    this.panels.forEach((panel, index) => {
      let clipPath = HIDDEN;
      if (index === from && progress < 1) clipPath = split.from;
      else if (index === to && progress > 0) clipPath = split.to;
      if (this.clipPaths[index] === clipPath) return;
      this.clipPaths[index] = clipPath;
      panel.style.clipPath = clipPath;
    });
  }
}

/** Frees everything a world holds on the graphics card. */
function disposeWorld({ scene, sun }: World) {
  scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points)) return;
    object.geometry.dispose();
    const material = object.material as Material;
    const uniforms = 'uniforms' in material ? Object.values(material.uniforms as object) : [];
    for (const { value } of uniforms) if (value instanceof Texture) value.dispose();
    material.dispose();
  });
  scene.environment?.dispose();
  sun.shadow.map?.dispose();
}
