import {
  ActionId,
  ConditionId,
  CubeInstance,
  CubeTemplate,
  EventId,
  GamePackage,
  LogicChain,
  nextUid,
} from './types';
import {
  getActionOptions,
  getConditionOptions,
  getEventOptions,
} from './logicRegistry';

export const EVENT_OPTIONS = getEventOptions() as Array<{ code: EventId; label: string }>;
export const CONDITION_OPTIONS = getConditionOptions() as Array<{ code: ConditionId; label: string }>;
export const ACTION_OPTIONS = getActionOptions() as Array<{ code: ActionId; label: string }>;

export function makeLogicChain(
  event: EventId,
  condition: ConditionId,
  actions: ActionId[]
): LogicChain {
  const events = getEventOptions();
  const conditions = getConditionOptions();
  const actionList = getActionOptions();
  const ev = events.find((e) => e.code === event) ?? events[0];
  const cd = conditions.find((c) => c.code === condition) ?? conditions[0];
  return {
    uid: nextUid('lc'),
    event: { uid: nextUid('ev'), kind: 'event', code: ev.code, label: ev.label },
    condition: { uid: nextUid('cd'), kind: 'condition', code: cd.code, label: cd.label },
    actions: actions.map((a) => {
      const found = actionList.find((opt) => opt.code === a) ?? actionList[0];
      return { uid: nextUid('ac'), kind: 'action', code: found.code, label: found.label };
    }),
  };
}

export const CUBE_CATALOG: CubeTemplate[] = [
  // === ПЕРСОНАЖИ ===
  {
    id: 'char.cat',
    name: 'Котёнок',
    role: 'character',
    rarity: 'starter',
    visual: 'cat',
    accentColor: '#F97316',
    shortDesc: 'Ловкий герой: быстро бегает и высоко прыгает по платформам.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isHero: true, speed: 240, jumpForce: 510, hp: 3 },
    components: [
      { type: 'movement', speed: 240 },
      { type: 'jump', force: 510 },
      { type: 'health', maxHp: 3 },
    ],
    defaultChildrenIds: ['part.body_cat', 'func.jump', 'func.health'],
  },
  {
    id: 'char.knight',
    name: 'Рыцарь',
    role: 'character',
    rarity: 'starter',
    visual: 'knight',
    accentColor: '#64748B',
    shortDesc: 'Отважный герой с мечом и щитом. Раскрой его, чтобы сменить снаряжение!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isHero: true, speed: 215, jumpForce: 490, hp: 4, hasLaserSword: true },
    components: [
      { type: 'movement', speed: 215 },
      { type: 'jump', force: 490 },
      { type: 'health', maxHp: 4 },
      { type: 'weapon', range: 36 },
    ],
    defaultChildrenIds: ['part.body_knight', 'obj.sword', 'func.health', 'func.jump', 'func.attack'],
  },
  {
    id: 'char.robot',
    name: 'Робот-бегун',
    role: 'character',
    rarity: 'starter',
    visual: 'robot',
    accentColor: '#2563EB',
    shortDesc: 'Быстрый кубик-робот, который обожает монетки и высокие пружины.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isHero: true, speed: 265, jumpForce: 500, hp: 3 },
    components: [
      { type: 'movement', speed: 265 },
      { type: 'jump', force: 500 },
      { type: 'health', maxHp: 3 },
    ],
    defaultChildrenIds: ['part.body_robot', 'func.jump', 'func.health'],
  },
  {
    id: 'char.rocket',
    name: 'Ракета',
    role: 'character',
    rarity: 'unlockable',
    visual: 'rocket',
    accentColor: '#EF4444',
    shortDesc: 'Умеет летать в любом направлении на реактивной тяге!',
    unlockHint: 'Пройди любую игру 1 раз',
    placeableOnGrid: true,
    defaultProps: { isHero: true, speed: 250, jumpForce: 460, hp: 3, hasJetpack: true, gravity: 0.45 },
    components: [
      { type: 'movement', speed: 250 },
      { type: 'jetpack', thrust: 1750 },
      { type: 'health', maxHp: 3 },
    ],
    defaultChildrenIds: ['part.body_rocket', 'func.jetpack', 'func.health'],
  },
  {
    id: 'char.slime',
    name: 'Монстр Слайм',
    role: 'character',
    rarity: 'starter',
    visual: 'slime',
    accentColor: '#22C55E',
    shortDesc: 'Прыгающий кубик-враг. На него можно прыгнуть сверху или победить мечом!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isEnemy: true, speed: 85, hp: 1, moving: true, hazard: true },
    defaultChildrenIds: ['func.patrol'],
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['hurt_player', 'play_sound'] },
    ],
  },
  {
    id: 'char.dragon',
    name: 'Мини-Дракон',
    role: 'character',
    rarity: 'unlockable',
    visual: 'dragon',
    accentColor: '#DC2626',
    shortDesc: 'Редкий страж уровня с 2 сердцами! При победе оставляет монетку.',
    unlockHint: 'Победи монстра в игре (прыгни сверху или ударь мечом)',
    placeableOnGrid: true,
    defaultProps: { isEnemy: true, speed: 120, hp: 2, moving: true, hazard: true },
    defaultChildrenIds: ['func.patrol'],
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['hurt_player', 'play_sound'] },
    ],
  },

  // === ОБЪЕКТЫ ===
  {
    id: 'obj.platform',
    name: 'Платформа',
    role: 'object',
    rarity: 'starter',
    visual: 'platform',
    accentColor: '#16A34A',
    shortDesc: 'Прочный строительный блок для земли, ступенек и стен.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isSolid: true },
  },
  {
    id: 'obj.moving_platform',
    name: 'Летающая платформа',
    role: 'object',
    rarity: 'unlockable',
    visual: 'moving_platform',
    accentColor: '#0EA5E9',
    shortDesc: 'Скользит влево и вправо, перевозя героя над пропастью.',
    unlockHint: 'Собери уровень из 10 или более кубиков',
    placeableOnGrid: true,
    defaultProps: { isSolid: true, moving: true, speed: 80 },
  },
  {
    id: 'obj.coin',
    name: 'Золотая монетка',
    role: 'object',
    rarity: 'starter',
    visual: 'coin',
    accentColor: '#F59E0B',
    shortDesc: 'Крутится и даёт +10 очков при касании.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { scoreValue: 10 },
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['add_score', 'play_sound', 'destroy_self'] },
    ],
  },
  {
    id: 'obj.star',
    name: 'Звезда',
    role: 'object',
    rarity: 'starter',
    visual: 'star',
    accentColor: '#EAB308',
    shortDesc: 'Главная цель сбора! Иногда нужна, чтобы открыть тайную дверь.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { scoreValue: 25 },
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['collect_star', 'play_sound', 'destroy_self'] },
    ],
  },
  {
    id: 'obj.spikes',
    name: 'Шипы',
    role: 'object',
    rarity: 'starter',
    visual: 'spikes',
    accentColor: '#EF4444',
    shortDesc: 'Опасная ловушка. Но внутри кубика можно сделать шипы безопасными!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { hazard: true },
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['hurt_player', 'play_sound'] },
    ],
  },
  {
    id: 'obj.spring',
    name: 'Пружина',
    role: 'object',
    rarity: 'unlockable',
    visual: 'spring',
    accentColor: '#EC4899',
    shortDesc: 'Высоко подбрасывает героя вверх со смешным звуком «Боинг!».',
    unlockHint: 'Поставь 3 звезды и коснись финиша в любой игре',
    placeableOnGrid: true,
    defaultProps: { bouncePower: 760 },
    components: [{ type: 'bounce', power: 760 }],
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['bounce_high', 'play_sound'] },
    ],
  },
  {
    id: 'obj.key',
    name: 'Золотой ключ',
    role: 'object',
    rarity: 'starter',
    visual: 'key',
    accentColor: '#D97706',
    shortDesc: 'Открывает запертую дверь-кубик.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: {},
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['collect_key', 'play_sound', 'destroy_self'] },
    ],
  },
  {
    id: 'obj.door',
    name: 'Секретная дверь',
    role: 'object',
    rarity: 'starter',
    visual: 'door',
    accentColor: '#92400E',
    shortDesc: 'Хранит 3 скрытых режима: от ключа, при касании или за 3 звезды!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: { isSolid: true, doorMode: 'key' },
    components: [{ type: 'door_lock', mode: 'key' }],
    defaultChildrenIds: ['func.door_behavior'],
    defaultLogic: [
      { event: 'on_touch', condition: 'has_key', actions: ['open_door', 'play_sound'] },
    ],
  },
  {
    id: 'obj.portal',
    name: 'Портал',
    role: 'object',
    rarity: 'unlockable',
    visual: 'portal',
    accentColor: '#8B5CF6',
    shortDesc: 'Поставь два портала — и герой мгновенно перенесётся от одного к другому!',
    unlockHint: 'Загляни внутрь кубика «Секретная дверь» или любого героя',
    placeableOnGrid: true,
    defaultProps: {},
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['teleport', 'play_sound'] },
    ],
  },
  {
    id: 'obj.chest',
    name: 'Сундук сокровищ',
    role: 'object',
    rarity: 'unlockable',
    visual: 'chest',
    accentColor: '#B45309',
    shortDesc: 'При касании осыпает монетками и приносит сразу +50 очков!',
    unlockHint: 'Открой дверь в лабиринте или забери ключ',
    placeableOnGrid: true,
    defaultProps: { scoreValue: 50 },
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['add_score', 'spawn_coin', 'play_sound', 'destroy_self'] },
    ],
  },
  {
    id: 'obj.finish',
    name: 'Финиш',
    role: 'object',
    rarity: 'starter',
    visual: 'finish',
    accentColor: '#10B981',
    shortDesc: 'Флажок победы! Завершает уровень с салютом.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: true,
    defaultProps: {},
    defaultLogic: [
      { event: 'on_touch', condition: 'always', actions: ['win_level', 'play_sound'] },
    ],
  },
  {
    id: 'obj.sword',
    name: 'Рыцарский меч',
    role: 'object',
    rarity: 'starter',
    visual: 'sword',
    accentColor: '#3B82F6',
    shortDesc: 'Вложенный кубик оружия. Его можно заменить на Лазерный меч!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { hasLaserSword: true },
    components: [{ type: 'weapon', range: 36 }],
  },
  {
    id: 'obj.laser_sword',
    name: 'Лазерный меч',
    role: 'object',
    rarity: 'creative',
    visual: 'laser_sword',
    accentColor: '#06B6D4',
    shortDesc: 'Световой клинок для космического рыцаря! Бьёт монстров на клавишу E / F.',
    unlockHint: 'Сыграй или разбери игру «Космический рыцарь»',
    placeableOnGrid: false,
    defaultProps: { hasLaserSword: true, trailColor: '#06B6D4' },
    components: [{ type: 'weapon', range: 42, trailColor: '#06B6D4' }],
  },

  // === СЦЕНЫ ===
  {
    id: 'scene.meadow',
    name: 'Солнечный луг',
    role: 'scene',
    rarity: 'starter',
    visual: 'meadow',
    accentColor: '#0EA5E9',
    shortDesc: 'Голубое небо, мягкие облака и зелёные холмы.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { skyTheme: 'meadow', gravity: 1 },
  },
  {
    id: 'scene.forest',
    name: 'Волшебный лес',
    role: 'scene',
    rarity: 'starter',
    visual: 'forest',
    accentColor: '#059669',
    shortDesc: 'Таинственные изумрудные деревья и светлячки.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { skyTheme: 'forest', gravity: 1 },
  },
  {
    id: 'scene.space',
    name: 'Космическая станция',
    role: 'scene',
    rarity: 'unlockable',
    visual: 'space',
    accentColor: '#4F46E5',
    shortDesc: 'Звёздное небо и пониженная лунная гравитация для высоких прыжков!',
    unlockHint: 'Раскрой кубик «Рыцарь» или запусти космический уровень',
    placeableOnGrid: false,
    defaultProps: { skyTheme: 'space', gravity: 0.65 },
  },
  {
    id: 'scene.dungeon',
    name: 'Каменный лабиринт',
    role: 'scene',
    rarity: 'starter',
    visual: 'dungeon',
    accentColor: '#475569',
    shortDesc: 'Каменные плиты для загадок, дверей и поиска сокровищ.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { skyTheme: 'dungeon', gravity: 0 },
  },

  // === ФУНКЦИИ И ВНУТРЕННИЕ КУБИКИ ===
  {
    id: 'part.body_cat',
    name: 'Тело Котёнка',
    role: 'object',
    rarity: 'starter',
    visual: 'cat',
    accentColor: '#F97316',
    shortDesc: 'Внешность героя: оранжевый кубик с ушками и усами.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'part.body_knight',
    name: 'Доспехи Рыцаря',
    role: 'object',
    rarity: 'starter',
    visual: 'knight',
    accentColor: '#64748B',
    shortDesc: 'Стальной шлем и броня рыцаря.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'part.body_robot',
    name: 'Корпус Робота',
    role: 'object',
    rarity: 'starter',
    visual: 'robot',
    accentColor: '#2563EB',
    shortDesc: 'Синий металлический корпус с антенной.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'part.body_rocket',
    name: 'Корпус Ракеты',
    role: 'object',
    rarity: 'unlockable',
    visual: 'rocket',
    accentColor: '#EF4444',
    shortDesc: 'Аэродинамический корпус с огненным соплом.',
    unlockHint: 'Открывается вместе с Ракетой',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'func.jump',
    name: 'Прыжок',
    role: 'function',
    rarity: 'starter',
    visual: 'jump',
    accentColor: '#F59E0B',
    shortDesc: 'Позволяет персонажу подпрыгивать в воздух.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { jumpForce: 510 },
    components: [{ type: 'jump', force: 510 }],
  },
  {
    id: 'func.double_jump',
    name: 'Двойной прыжок',
    role: 'function',
    rarity: 'unlockable',
    visual: 'double_jump',
    accentColor: '#F59E0B',
    shortDesc: 'Прыгни ещё раз прямо в воздухе! Очень удобно в сложных уровнях.',
    unlockHint: 'Собери 5 монеток или звёзд в одном уровне',
    placeableOnGrid: false,
    defaultProps: { hasDoubleJump: true },
    components: [{ type: 'jump', extraAirJumps: 1 }],
  },
  {
    id: 'func.jetpack',
    name: 'Реактивный ранец',
    role: 'function',
    rarity: 'unlockable',
    visual: 'jetpack',
    accentColor: '#EF4444',
    shortDesc: 'Удерживай Пробел или Вверх, чтобы взлететь на реактивной струе!',
    unlockHint: 'Изучи кубик «Космический рыцарь» или пройди 2 игры',
    placeableOnGrid: false,
    defaultProps: { hasJetpack: true },
    components: [{ type: 'jetpack', thrust: 1750 }],
  },
  {
    id: 'func.magnet',
    name: 'Магнит монет',
    role: 'function',
    rarity: 'creative',
    visual: 'magnet',
    accentColor: '#EC4899',
    shortDesc: 'Притягивает ближайшие монетки и звёзды прямо к герою!',
    unlockHint: 'Сохрани свою первую игру в Витрину',
    placeableOnGrid: false,
    defaultProps: { hasMagnet: true },
    components: [{ type: 'magnet', radius: 160 }],
  },
  {
    id: 'func.speed_boost',
    name: 'Турбо-скорость x2',
    role: 'function',
    rarity: 'creative',
    visual: 'speed',
    accentColor: '#06B6D4',
    shortDesc: 'Ускоряет персонажа и оставляет за ним цветной след.',
    unlockHint: 'Используй Пружину или Портал в своём уровне',
    placeableOnGrid: false,
    defaultProps: { speed: 340, trailColor: '#F59E0B' },
    components: [{ type: 'movement', speed: 340, trailColor: '#F59E0B' }],
  },
  {
    id: 'func.health',
    name: 'Здоровье (Сердца)',
    role: 'function',
    rarity: 'starter',
    visual: 'health',
    accentColor: '#E11D48',
    shortDesc: 'Следит за жизнями героя и показывает сердечки.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { hp: 3 },
    components: [{ type: 'health', maxHp: 3 }],
  },
  {
    id: 'func.attack',
    name: 'Способность: Атака',
    role: 'function',
    rarity: 'starter',
    visual: 'attack',
    accentColor: '#EA580C',
    shortDesc: 'Содержит внутри целую цепочку кубиков атаки: поиск цели, дистанция, урон!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { hasLaserSword: true },
    components: [{ type: 'weapon', range: 36 }],
    defaultChildrenIds: ['sub.find_target', 'sub.check_dist', 'sub.deal_dmg'],
  },
  {
    id: 'sub.find_target',
    name: 'Найти врага рядом',
    role: 'function',
    rarity: 'starter',
    visual: 'radar',
    accentColor: '#F59E0B',
    shortDesc: 'Проверяет, есть ли монстр перед героем.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'sub.check_dist',
    name: 'Проверить дистанцию',
    role: 'function',
    rarity: 'starter',
    visual: 'ruler',
    accentColor: '#F59E0B',
    shortDesc: 'Срабатывает на расстоянии удара мечом.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'sub.deal_dmg',
    name: 'Нанести урон + звук',
    role: 'function',
    rarity: 'starter',
    visual: 'spark',
    accentColor: '#EF4444',
    shortDesc: 'Отнимает здоровье монстру и запускает вспышку.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: {},
  },
  {
    id: 'func.patrol',
    name: 'Патруль туда-сюда',
    role: 'function',
    rarity: 'starter',
    visual: 'patrol',
    accentColor: '#22C55E',
    shortDesc: 'Заставляет монстра ходить по платформе и разворачиваться у края.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { moving: true },
  },
  {
    id: 'func.door_behavior',
    name: 'Правило Двери',
    role: 'function',
    rarity: 'starter',
    visual: 'door_rule',
    accentColor: '#D97706',
    shortDesc: 'Секретный кубик внутри двери: выбери, как именно она открывается!',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { doorMode: 'key' },
    components: [{ type: 'door_lock', mode: 'key' }],
  },

  // === МЕХАНИКИ (ГОТОВЫЕ СИСТЕМЫ) ===
  {
    id: 'mech.platformer',
    name: 'Механика: Платформер',
    role: 'mechanic',
    rarity: 'starter',
    visual: 'platformer',
    accentColor: '#6366F1',
    shortDesc: 'Гравитация, прыжки по платформам, сбор звёзд и битва с монстрами.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { mechanicMode: 'platformer', gravity: 1 },
  },
  {
    id: 'mech.maze',
    name: 'Механика: Лабиринт',
    role: 'mechanic',
    rarity: 'starter',
    visual: 'maze',
    accentColor: '#4F46E5',
    shortDesc: 'Вид сверху: движение на 4 стороны, ключи, запертые двери и поиск сокровищ.',
    unlockHint: 'Доступен сразу',
    placeableOnGrid: false,
    defaultProps: { mechanicMode: 'maze', gravity: 0 },
  },
  {
    id: 'mech.runner',
    name: 'Механика: Бесконечный раннер',
    role: 'mechanic',
    rarity: 'unlockable',
    visual: 'runner',
    accentColor: '#8B5CF6',
    shortDesc: 'Герой бежит сам вперёд, а ты вовремя перепрыгиваешь преграды!',
    unlockHint: 'Пройди стартовый уровень «Собери раннер» или 1 игру',
    placeableOnGrid: false,
    defaultProps: { mechanicMode: 'runner', autoRun: true, gravity: 1 },
  },
  {
    id: 'mech.space_flight',
    name: 'Механика: Космо-полёт',
    role: 'mechanic',
    rarity: 'creative',
    visual: 'space_flight',
    accentColor: '#0284C7',
    shortDesc: 'Низкая невесомость и свободный полёт по всему экрану!',
    unlockHint: 'Открой кубик «Ракета» или «Реактивный ранец»',
    placeableOnGrid: false,
    defaultProps: { mechanicMode: 'space', gravity: 0.35, hasJetpack: true },
  },
];

export function getTemplate(id: string): CubeTemplate {
  return CUBE_CATALOG.find((t) => t.id === id) ?? CUBE_CATALOG[0];
}

export function instantiateCube(
  templateId: string,
  overrides: Partial<CubeInstance> = {},
  depth = 0
): CubeInstance {
  const tpl = getTemplate(templateId);
  const children: CubeInstance[] =
    depth < 3 && tpl.defaultChildrenIds
      ? tpl.defaultChildrenIds.map((cid) => instantiateCube(cid, {}, depth + 1))
      : [];

  const logicChains: LogicChain[] = (tpl.defaultLogic ?? []).map((item) =>
    makeLogicChain(item.event, item.condition, item.actions)
  );

  return {
    uid: nextUid('cube'),
    templateId: tpl.id,
    name: overrides.name ?? tpl.name,
    role: tpl.role,
    visual: overrides.visual ?? tpl.visual,
    description: overrides.description ?? tpl.shortDesc,
    props: { ...tpl.defaultProps, ...(overrides.props ?? {}) },
    components:
      overrides.components ??
      (tpl.components ? tpl.components.map((comp) => ({ ...comp })) : undefined),
    children: overrides.children ?? children,
    logicChains: overrides.logicChains ?? logicChains,
    gridX: overrides.gridX,
    gridY: overrides.gridY,
  };
}

function buildGridFromAscii(
  rows: string[],
  legend: Record<string, { templateId: string; props?: Partial<CubeInstance['props']> }>
): CubeInstance[] {
  const items: CubeInstance[] = [];
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const spec = legend[ch];
      if (spec) {
        items.push(
          instantiateCube(spec.templateId, {
            gridX: x,
            gridY: y,
            props: spec.props ?? {},
          })
        );
      }
    }
  }
  return items;
}

export function createStarterCatGame(): GamePackage {
  const levelCubes = buildGridFromAscii(
    [
      '....................',
      '....................',
      '...............*...F',
      '.............#######',
      '........*..c........',
      '.......#####........',
      '...c..........m.....',
      '..####......######..',
      '......*..c..........',
      '.H..#######..^^..c..',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.cat' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      '^': { templateId: 'obj.spikes' },
      'm': { templateId: 'char.slime' },
      'F': { templateId: 'obj.finish' },
    }
  );

  const scene = instantiateCube('scene.meadow', {
    children: levelCubes,
  });
  const mechanic = instantiateCube('mech.platformer');
  const rootCube: CubeInstance = {
    uid: nextUid('game'),
    templateId: 'mech.platformer',
    name: 'Прыгающий кот',
    role: 'mechanic',
    visual: 'platformer',
    description: 'Классический 2D-платформер с котёнком, звёздами, шипами и флагом финиша.',
    props: { mechanicMode: 'platformer', gravity: 1 },
    children: [mechanic, scene],
    logicChains: [],
  };

  return {
    id: 'starter-cat',
    title: 'Прыгающий кот',
    subtitle: 'Платформер · Котёнок · Звёзды и шипы',
    coverImage: '/src/assets/images/starter_cat_platformer_1796326483210.jpg',
    rootCube,
    author: 'Идея №1',
  };
}

export function createSpaceKnightGame(): GamePackage {
  const knight = instantiateCube('char.knight', {
    gridX: 1,
    gridY: 9,
    props: { isHero: true, speed: 225, jumpForce: 490, hp: 4, hasJetpack: true, hasLaserSword: true },
    children: [
      instantiateCube('part.body_knight'),
      instantiateCube('obj.laser_sword'),
      instantiateCube('func.jetpack'),
      instantiateCube('func.health'),
      instantiateCube('func.attack'),
    ],
  });

  const levelCubes = buildGridFromAscii(
    [
      '....................',
      '..............*....F',
      '............#####...',
      '......*..c..........',
      '.....====.......m...',
      '..............######',
      '..c......S..........',
      '.###....###...*.....',
      '.......m....#####...',
      '....######........c.',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      '=': { templateId: 'obj.moving_platform' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      'S': { templateId: 'obj.spring' },
      'm': { templateId: 'char.slime' },
      'F': { templateId: 'obj.finish' },
    }
  );
  levelCubes.push(knight);

  const scene = instantiateCube('scene.space', {
    children: levelCubes,
  });
  const mechanic = instantiateCube('mech.platformer', {
    props: { mechanicMode: 'platformer', gravity: 0.65 },
  });

  return {
    id: 'starter-space-knight',
    title: 'Космический рыцарь',
    subtitle: 'Платформер · Реактивный ранец · Лазерный меч',
    coverImage: '/src/assets/images/starter_space_knight_1796326485344.jpg',
    rootCube: {
      uid: nextUid('game'),
      templateId: 'mech.platformer',
      name: 'Космический рыцарь',
      role: 'mechanic',
      visual: 'space',
      description: 'Рыцарь с реактивным ранцем и лазерным мечом на лунных платформах.',
      props: { mechanicMode: 'platformer', gravity: 0.65 },
      children: [mechanic, scene],
      logicChains: [],
    },
    author: 'Идея №2',
  };
}

export function createMazeKeyGame(): GamePackage {
  const levelCubes = buildGridFromAscii(
    [
      '####################',
      '#H....#...*....#..C#',
      '#.###.#.######.#.#.#',
      '#...#.....#....#D#.#',
      '###.#####.#.##.#.#.#',
      '#...#...#.#..#...#.#',
      '#.###.#.#.##.#####.#',
      '#..*..#.#....#..*..#',
      '#.#####.####.#.###.#',
      '#.....#....#.#...K.#',
      '#..c..m....#.......#',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.cat' },
      'K': { templateId: 'obj.key' },
      'D': { templateId: 'obj.door' },
      'C': { templateId: 'obj.finish' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      'm': { templateId: 'char.slime' },
    }
  );

  const scene = instantiateCube('scene.dungeon', {
    children: levelCubes,
  });
  const mechanic = instantiateCube('mech.maze');

  return {
    id: 'starter-maze-key',
    title: 'Лабиринт с ключом',
    subtitle: 'Лабиринт · Секретная дверь · Загадка',
    coverImage: '/src/assets/images/starter_maze_key_1796326484210.jpg',
    rootCube: {
      uid: nextUid('game'),
      templateId: 'mech.maze',
      name: 'Лабиринт с ключом',
      role: 'mechanic',
      visual: 'maze',
      description: 'Найди золотой ключ, открой секретную дверь и забери сокровище.',
      props: { mechanicMode: 'maze', gravity: 0 },
      children: [mechanic, scene],
      logicChains: [],
    },
    author: 'Идея №3',
  };
}

export function createRobotRunnerGame(): GamePackage {
  const levelCubes = buildGridFromAscii(
    [
      '....................',
      '....................',
      '..............*....F',
      '............#####...',
      '.......c..c.........',
      '......#####.........',
      '................c...',
      '...c....S....#####..',
      '..###..###..........',
      '.H.........^^...c...',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.robot' },
      'S': { templateId: 'obj.spring' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      '^': { templateId: 'obj.spikes' },
      'F': { templateId: 'obj.finish' },
    }
  );

  const scene = instantiateCube('scene.meadow', {
    children: levelCubes,
  });
  const mechanic = instantiateCube('mech.runner');

  return {
    id: 'starter-robot-runner',
    title: 'Собери раннер',
    subtitle: 'Авто-бег · Пружины · Монетки и шипы',
    coverImage: '/src/assets/images/starter_robot_runner_1796326485952.jpg',
    rootCube: {
      uid: nextUid('game'),
      templateId: 'mech.runner',
      name: 'Собери раннер',
      role: 'mechanic',
      visual: 'runner',
      description: 'Робот бежит сам, а тебе нужно вовремя прыгать через шипы на пружины.',
      props: { mechanicMode: 'runner', autoRun: true, gravity: 1 },
      children: [mechanic, scene],
      logicChains: [],
    },
    author: 'Идея №4',
  };
}

export function createShowcaseGames(): GamePackage[] {
  // Showcase 1: Portal Teleport Puzzle ("Самая неожиданная механика")
  const portalLevel = buildGridFromAscii(
    [
      '....................',
      '.................C.F',
      '..............######',
      '......*....P........',
      '.....#####..........',
      '....................',
      '..P......c..c.......',
      '.###....######..m...',
      '...............###..',
      '.H..c...............',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.cat' },
      'P': { templateId: 'obj.portal' },
      'C': { templateId: 'obj.chest' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      'm': { templateId: 'char.slime' },
      'F': { templateId: 'obj.finish' },
    }
  );

  // Showcase 2: Bounce Party ("Самая смешная игра")
  const bounceLevel = buildGridFromAscii(
    [
      '....................',
      '...*...*...*...*...F',
      '..................##',
      '....c....c....c.....',
      '...###..###..###....',
      '....................',
      '..S....S....S....S..',
      '.###..###..###..###.',
      '....................',
      '.H...S.....S....S...',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.robot' },
      'S': { templateId: 'obj.spring' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      'F': { templateId: 'obj.finish' },
    }
  );

  // Showcase 3: Rocket Micro Dash ("Лучший короткий уровень")
  const rocketLevel = buildGridFromAscii(
    [
      '....................',
      '..*....^^^.......C.F',
      '.......###.....#####',
      '.....c.......*......',
      '....###.....###.....',
      '.........c..........',
      '........###...^^....',
      '..*..........####...',
      '.###................',
      '.H.....c...c........',
      '####################',
      '####################',
    ],
    {
      '#': { templateId: 'obj.platform' },
      'H': { templateId: 'char.rocket' },
      'C': { templateId: 'obj.chest' },
      '*': { templateId: 'obj.star' },
      'c': { templateId: 'obj.coin' },
      '^': { templateId: 'obj.spikes' },
      'F': { templateId: 'obj.finish' },
    }
  );

  return [
    {
      id: 'showcase-portals',
      title: 'Прыжок в портал',
      subtitle: 'Телепорты · Сундук · Волшебный лес',
      awardBadge: 'Самая неожиданная механика',
      author: 'Алиса, 9 лет',
      rootCube: {
        uid: nextUid('game'),
        templateId: 'mech.platformer',
        name: 'Прыжок в портал',
        role: 'mechanic',
        visual: 'platformer',
        description: 'Войди в первый портал, чтобы оказаться наверху прямо возле сундука!',
        props: { mechanicMode: 'platformer', gravity: 1 },
        children: [
          instantiateCube('mech.platformer'),
          instantiateCube('scene.forest', { children: portalLevel }),
        ],
        logicChains: [],
      },
    },
    {
      id: 'showcase-springs',
      title: 'Батутный парк',
      subtitle: 'Сплошные пружины · Звёздный дождь',
      awardBadge: 'Самая смешная игра',
      author: 'Макс, 8 лет',
      rootCube: {
        uid: nextUid('game'),
        templateId: 'mech.platformer',
        name: 'Батутный парк',
        role: 'mechanic',
        visual: 'platformer',
        description: 'Уровень, где почти весь пол состоит из пружинок!',
        props: { mechanicMode: 'platformer', gravity: 0.9 },
        children: [
          instantiateCube('mech.platformer'),
          instantiateCube('scene.meadow', { children: bounceLevel }),
        ],
        logicChains: [],
      },
    },
    {
      id: 'showcase-rocket',
      title: 'Космо-ракета за 10 секунд',
      subtitle: 'Ракета · Низкая гравитация · Шипы',
      awardBadge: 'Лучший короткий уровень',
      author: 'Тимур, 10 лет',
      rootCube: {
        uid: nextUid('game'),
        templateId: 'mech.space_flight',
        name: 'Космо-ракета за 10 секунд',
        role: 'mechanic',
        visual: 'space_flight',
        description: 'Пролети на ракете между космическими шипами к сундуку!',
        props: { mechanicMode: 'space', gravity: 0.38, hasJetpack: true },
        children: [
          instantiateCube('mech.space_flight'),
          instantiateCube('scene.space', { children: rocketLevel }),
        ],
        logicChains: [],
      },
    },
  ];
}

export const STARTER_UNLOCKED_IDS = CUBE_CATALOG.filter((c) => c.rarity === 'starter').map((c) => c.id);
