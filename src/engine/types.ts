export type CubeRole = 'character' | 'object' | 'scene' | 'function' | 'mechanic';

export type CubeRarity = 'starter' | 'unlockable' | 'creative';

export type ConnectorKind = 'event' | 'condition' | 'action' | 'target' | 'container';

export type EventId = 'on_touch' | 'on_jump' | 'on_attack' | 'on_timer' | 'on_start';
export type ConditionId = 'always' | 'has_key' | 'stars_3' | 'near_enemy';
export type ActionId =
  | 'add_score'
  | 'collect_star'
  | 'collect_key'
  | 'play_sound'
  | 'destroy_self'
  | 'win_level'
  | 'hurt_player'
  | 'bounce_high'
  | 'teleport'
  | 'open_door'
  | 'spawn_coin'
  | 'laser_slash';

export interface LogicConnectorBlock {
  uid: string;
  kind: ConnectorKind;
  code: string;
  label: string;
}

export interface LogicChain {
  uid: string;
  event: LogicConnectorBlock;
  condition: LogicConnectorBlock;
  actions: LogicConnectorBlock[];
}

export type MechanicMode = 'platformer' | 'maze' | 'runner' | 'space';
export type SkyTheme = 'meadow' | 'forest' | 'space' | 'dungeon';
export type DoorMode = 'touch' | 'key' | 'stars';

export type CubeComponent =
  | { type: 'movement'; speed: number; trailColor?: string }
  | { type: 'jump'; force?: number; extraAirJumps?: number }
  | { type: 'jetpack'; thrust?: number }
  | { type: 'weapon'; range?: number; trailColor?: string }
  | { type: 'magnet'; radius?: number }
  | { type: 'health'; maxHp: number }
  | { type: 'patrol'; speed?: number; range?: number }
  | { type: 'bounce'; power: number }
  | { type: 'hazard'; damage?: number }
  | { type: 'door_lock'; mode: DoorMode };

export interface CubeProps {
  speed?: number;
  jumpForce?: number;
  hp?: number;
  gravity?: number;
  bouncePower?: number;
  hazard?: boolean;
  moving?: boolean;
  autoRun?: boolean;
  doorMode?: DoorMode;
  skyTheme?: SkyTheme;
  mechanicMode?: MechanicMode;
  isHero?: boolean;
  isEnemy?: boolean;
  isSolid?: boolean;
  hasDoubleJump?: boolean;
  hasJetpack?: boolean;
  hasLaserSword?: boolean;
  hasMagnet?: boolean;
  scoreValue?: number;
  trailColor?: string;
}

export interface CubeInstance {
  uid: string;
  templateId: string;
  name: string;
  role: CubeRole;
  visual: string;
  description?: string;
  props: CubeProps;
  components?: CubeComponent[];
  children: CubeInstance[];
  logicChains: LogicChain[];
  gridX?: number;
  gridY?: number;
}

/**
 * CubeAssembly represents a composed CubeInstance tree (e.g. an equipped hero,
 * a contraption, a level scene, or an entire playable game) reusable as a single cube.
 */
export type CubeAssembly = CubeInstance;

export interface CubeTemplate {
  id: string;
  name: string;
  role: CubeRole;
  rarity: CubeRarity;
  visual: string;
  accentColor: string;
  shortDesc: string;
  unlockHint: string;
  placeableOnGrid: boolean;
  defaultProps: CubeProps;
  components?: CubeComponent[];
  defaultChildrenIds?: string[];
  defaultLogic?: Array<{
    event: EventId;
    condition: ConditionId;
    actions: ActionId[];
  }>;
}

export interface GamePackage {
  id: string;
  title: string;
  subtitle: string;
  awardBadge?: string;
  coverImage?: string;
  rootCube: CubeInstance;
  author?: string;
}

export interface WorldParkCube {
  id: string;
  name: string;
  games: GamePackage[];
}

let uidCounter = 100;
export function nextUid(prefix = 'c'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function cloneCube(cube: CubeInstance, keepUids = false): CubeInstance {
  return {
    ...cube,
    uid: keepUids ? cube.uid : nextUid('cube'),
    props: { ...cube.props },
    components: cube.components ? cube.components.map((comp) => ({ ...comp })) : undefined,
    children: cube.children.map((ch) => cloneCube(ch, keepUids)),
    logicChains: cube.logicChains.map((lc) => ({
      uid: keepUids ? lc.uid : nextUid('lc'),
      event: { ...lc.event, uid: keepUids ? lc.event.uid : nextUid('ev') },
      condition: { ...lc.condition, uid: keepUids ? lc.condition.uid : nextUid('cd') },
      actions: lc.actions.map((a) => ({ ...a, uid: keepUids ? a.uid : nextUid('ac') })),
    })),
  };
}

export function findCubePath(root: CubeInstance, targetUid: string): CubeInstance[] | null {
  if (root.uid === targetUid) {
    return [root];
  }
  for (const child of root.children) {
    const sub = findCubePath(child, targetUid);
    if (sub) {
      return [root, ...sub];
    }
  }
  return null;
}

export function findCubeByUid(root: CubeInstance, targetUid: string): CubeInstance | null {
  if (root.uid === targetUid) return root;
  for (const child of root.children) {
    const found = findCubeByUid(child, targetUid);
    if (found) return found;
  }
  return null;
}

export function updateCubeByUid(
  root: CubeInstance,
  targetUid: string,
  updater: (cube: CubeInstance) => CubeInstance
): CubeInstance {
  if (root.uid === targetUid) {
    return updater(root);
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateCubeByUid(child, targetUid, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function removeCubeByUid(root: CubeInstance, targetUid: string): CubeInstance {
  const filtered = root.children.filter((c) => c.uid !== targetUid);
  if (filtered.length !== root.children.length) {
    return { ...root, children: filtered };
  }
  return {
    ...root,
    children: root.children.map((c) => removeCubeByUid(c, targetUid)),
  };
}

export function countNestedCubes(cube: CubeInstance): number {
  let count = 0;
  for (const ch of cube.children) {
    count += 1 + countNestedCubes(ch);
  }
  return count;
}

export function collectTemplateIds(cube: CubeInstance, maxDepth = 16): Set<string> {
  const ids = new Set<string>();
  const walk = (node: CubeInstance, depth: number) => {
    if (depth > maxDepth) return;
    ids.add(node.templateId);
    for (const ch of node.children) {
      walk(ch, depth + 1);
    }
  };
  walk(cube, 0);
  return ids;
}

export function wouldCreateCycle(
  root: CubeInstance,
  parentUid: string,
  candidateTemplateId: string,
  candidateSubtree?: CubeInstance
): boolean {
  const path = findCubePath(root, parentUid);
  if (!path) return false;
  const ancestorIds = new Set(path.map((ancestor) => ancestor.templateId));
  if (ancestorIds.has(candidateTemplateId)) {
    return true;
  }
  if (candidateSubtree) {
    const descendantIds = collectTemplateIds(candidateSubtree);
    for (const id of descendantIds) {
      if (ancestorIds.has(id)) return true;
    }
  }
  return false;
}

export const ROLE_META: Record<
  CubeRole,
  { label: string; plural: string; color: string; bg: string; border: string; text: string }
> = {
  character: {
    label: 'Персонаж',
    plural: 'Персонажи',
    color: '#F97316',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-700',
  },
  object: {
    label: 'Объект',
    plural: 'Объекты',
    color: '#10B981',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
  },
  scene: {
    label: 'Сцена',
    plural: 'Сцены',
    color: '#0EA5E9',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-700',
  },
  function: {
    label: 'Функция',
    plural: 'Функции',
    color: '#F59E0B',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
  },
  mechanic: {
    label: 'Механика',
    plural: 'Механики',
    color: '#6366F1',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    text: 'text-indigo-700',
  },
};

export const RARITY_LABEL: Record<CubeRarity, string> = {
  starter: 'Базовый',
  unlockable: 'Открываемый',
  creative: 'Творческий',
};
