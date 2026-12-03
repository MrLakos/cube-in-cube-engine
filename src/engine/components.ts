import { CubeComponent, CubeInstance, DoorMode } from './types';

export interface ResolvedCapabilities {
  hasDoubleJump: boolean;
  maxAirJumps: number;
  hasJetpack: boolean;
  jetpackThrust: number;
  hasLaserSword: boolean;
  hasMagnet: boolean;
  magnetRadius: number;
  speed: number;
  jumpForce: number;
  maxHp: number;
  visual: string;
  trailColor?: string;
}

const MAX_TRAVERSAL_DEPTH = 12;

function applyComponent(comp: CubeComponent, out: ResolvedCapabilities, isRoot: boolean) {
  switch (comp.type) {
    case 'movement':
      out.speed = isRoot ? comp.speed : Math.max(out.speed, comp.speed);
      if (comp.trailColor) out.trailColor = comp.trailColor;
      break;
    case 'jump':
      if (typeof comp.force === 'number') {
        out.jumpForce = isRoot ? comp.force : Math.max(out.jumpForce, comp.force);
      }
      if (typeof comp.extraAirJumps === 'number' && comp.extraAirJumps > 0) {
        out.maxAirJumps = Math.max(out.maxAirJumps, 1 + comp.extraAirJumps);
        out.hasDoubleJump = true;
      }
      break;
    case 'jetpack':
      out.hasJetpack = true;
      if (typeof comp.thrust === 'number') {
        out.jetpackThrust = Math.max(out.jetpackThrust, comp.thrust);
      }
      break;
    case 'weapon':
      out.hasLaserSword = true;
      if (comp.trailColor) out.trailColor = comp.trailColor;
      break;
    case 'magnet':
      out.hasMagnet = true;
      if (typeof comp.radius === 'number') {
        out.magnetRadius = Math.max(out.magnetRadius, comp.radius);
      }
      break;
    case 'health':
      out.maxHp = isRoot ? comp.maxHp : Math.max(out.maxHp, comp.maxHp);
      break;
    default:
      break;
  }
}

/**
 * Replaces an existing component of the same `type` or appends it if absent.
 */
export function upsertCubeComponent(
  components: CubeComponent[] | undefined,
  next: CubeComponent
): CubeComponent[] {
  const list = components ? [...components] : [];
  const idx = list.findIndex((c) => c.type === next.type);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...next } as CubeComponent;
  } else {
    list.push(next);
  }
  return list;
}

/**
 * Resolves runtime capabilities of a cube and all its nested children using
 * universal CubeComponents first, with full backward compatibility for legacy
 * props and pre-2.0 saved cubes that lack an explicit `components` array.
 */
export function resolveCubeCapabilities(cube: CubeInstance): ResolvedCapabilities {
  const out: ResolvedCapabilities = {
    hasDoubleJump: Boolean(cube.props.hasDoubleJump),
    maxAirJumps: cube.props.hasDoubleJump ? 2 : 1,
    hasJetpack: Boolean(cube.props.hasJetpack),
    jetpackThrust: 1750,
    hasLaserSword: Boolean(cube.props.hasLaserSword),
    hasMagnet: Boolean(cube.props.hasMagnet),
    magnetRadius: 160,
    speed: cube.props.speed ?? 230,
    jumpForce: cube.props.jumpForce ?? 500,
    maxHp: cube.props.hp ?? 3,
    visual: cube.visual,
    trailColor: cube.props.trailColor,
  };

  const visit = (node: CubeInstance, depth: number) => {
    if (depth > MAX_TRAVERSAL_DEPTH) return;

    // 1. Primary path: data-driven CubeComponents (templateId-agnostic)
    if (node.components && node.components.length > 0) {
      for (const comp of node.components) {
        applyComponent(comp, out, depth === 0);
      }
    }

    // 2. Backward-compatible prop aggregation (for older saved cubes without `components`)
    if (depth > 0) {
      if (node.props.hasDoubleJump) {
        out.hasDoubleJump = true;
        out.maxAirJumps = Math.max(out.maxAirJumps, 2);
      }
      if (node.props.hasJetpack) out.hasJetpack = true;
      if (node.props.hasLaserSword) out.hasLaserSword = true;
      if (node.props.hasMagnet) out.hasMagnet = true;
      if (typeof node.props.speed === 'number') {
        out.speed = Math.max(out.speed, node.props.speed);
      }
      if (typeof node.props.jumpForce === 'number') {
        out.jumpForce = Math.max(out.jumpForce, node.props.jumpForce);
      }
      if (typeof node.props.hp === 'number') {
        out.maxHp = Math.max(out.maxHp, node.props.hp);
      }
      if (node.props.trailColor) {
        out.trailColor = node.props.trailColor;
      }
      if (node.templateId.startsWith('part.body_')) {
        out.visual = node.visual;
      }
    }

    for (const child of node.children) {
      visit(child, depth + 1);
    }
  };

  visit(cube, 0);
  return out;
}

/**
 * Resolves the effective door lock behavior from components, nested rule cubes,
 * props, or logic chains (backward compatible).
 */
export function resolveDoorMode(cube: CubeInstance): DoorMode {
  // Check child cubes first (e.g. edited inner rule cube)
  for (const ch of cube.children) {
    const comp = ch.components?.find((c): c is { type: 'door_lock'; mode: DoorMode } => c.type === 'door_lock');
    if (comp) return comp.mode;
    if (ch.props.doorMode) return ch.props.doorMode;
  }
  const ownComp = cube.components?.find((c): c is { type: 'door_lock'; mode: DoorMode } => c.type === 'door_lock');
  if (ownComp) return ownComp.mode;
  if (cube.props.doorMode) return cube.props.doorMode;
  const lc = cube.logicChains[0];
  if (lc?.condition.code === 'stars_3') return 'stars';
  if (lc?.condition.code === 'always') return 'touch';
  return 'key';
}

export function resolveBouncePower(cube: CubeInstance): number {
  const comp = cube.components?.find((c): c is { type: 'bounce'; power: number } => c.type === 'bounce');
  if (comp) return comp.power;
  return cube.props.bouncePower ?? 750;
}
