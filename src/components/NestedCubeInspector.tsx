import React, { useState } from 'react';
import {
  ChevronRight,
  Layers,
  Plus,
  Trash2,
  Zap,
  HelpCircle,
  Play,
  ArrowUpRight,
  Lock,
} from 'lucide-react';
import {
  ActionId,
  ConditionId,
  CubeInstance,
  DoorMode,
  EventId,
  MechanicMode,
  ROLE_META,
  SkyTheme,
  findCubeByUid,
  findCubePath,
  nextUid,
  wouldCreateCycle,
} from '../engine/types';
import {
  CUBE_CATALOG,
  instantiateCube,
  makeLogicChain,
} from '../engine/catalog';
import { resolveDoorMode, upsertCubeComponent } from '../engine/components';
import {
  getActionOptions,
  getConditionOptions,
  getEventOptions,
} from '../engine/logicRegistry';
import { CubeVisualIcon } from './CubeVisualIcon';
import { sound } from '../engine/sound';

interface NestedCubeInspectorProps {
  rootCube: CubeInstance;
  inspectedUid: string;
  unlockedIds: string[];
  onSelectInspect: (uid: string) => void;
  onUpdateCube: (uid: string, updater: (cube: CubeInstance) => CubeInstance) => void;
  onDiscoveryEvent?: (event: 'inspect_cube' | 'inspect_door' | 'add_logic') => void;
}

const NESTABLE_IDS = [
  'func.double_jump',
  'func.jetpack',
  'obj.laser_sword',
  'func.magnet',
  'func.speed_boost',
  'func.attack',
  'func.jump',
  'func.health',
  'obj.sword',
];

export const NestedCubeInspector: React.FC<NestedCubeInspectorProps> = ({
  rootCube,
  inspectedUid,
  unlockedIds,
  onSelectInspect,
  onUpdateCube,
  onDiscoveryEvent,
}) => {
  const [showAddChild, setShowAddChild] = useState(false);

  const inspected = findCubeByUid(rootCube, inspectedUid) ?? rootCube;
  const breadcrumbPath = findCubePath(rootCube, inspected.uid) ?? [rootCube];
  const roleMeta = ROLE_META[inspected.role];

  // For Scene cubes, separate nested system cubes vs grid-placed items so the inspector stays tidy
  const nestedParts =
    inspected.role === 'scene'
      ? inspected.children.filter((c) => typeof c.gridX !== 'number')
      : inspected.children;
  const gridPlacedCount =
    inspected.role === 'scene'
      ? inspected.children.filter((c) => typeof c.gridX === 'number').length
      : 0;

  const handleDiveIn = (childUid: string, templateId: string) => {
    sound.playSnap();
    onSelectInspect(childUid);
    if (templateId === 'obj.door' || templateId === 'func.door_behavior') {
      onDiscoveryEvent?.('inspect_door');
    } else {
      onDiscoveryEvent?.('inspect_cube');
    }
  };

  const handleAddNestedChild = (templateId: string) => {
    if (wouldCreateCycle(rootCube, inspected.uid, templateId)) {
      return;
    }
    const newChild = instantiateCube(templateId);
    sound.playSnap();
    onUpdateCube(inspected.uid, (cube) => ({
      ...cube,
      children: [...cube.children, newChild],
    }));
    setShowAddChild(false);
  };

  const handleRemoveChild = (childUid: string) => {
    sound.playSnap();
    onUpdateCube(inspected.uid, (cube) => ({
      ...cube,
      children: cube.children.filter((c) => c.uid !== childUid),
    }));
  };

  const handleAddLogicChain = () => {
    sound.playSnap();
    const newChain = makeLogicChain('on_touch', 'always', ['add_score', 'play_sound']);
    onUpdateCube(inspected.uid, (cube) => ({
      ...cube,
      logicChains: [...cube.logicChains, newChain],
    }));
    onDiscoveryEvent?.('add_logic');
  };

  const handleUpdateDoorMode = (mode: DoorMode) => {
    sound.playSnap();
    const nextChain = makeLogicChain(
      'on_touch',
      mode === 'key' ? 'has_key' : mode === 'stars' ? 'stars_3' : 'always',
      ['open_door', 'play_sound']
    );
    onUpdateCube(inspected.uid, (cube) => ({
      ...cube,
      props: { ...cube.props, doorMode: mode },
      components: upsertCubeComponent(cube.components, { type: 'door_lock', mode }),
      logicChains: [nextChain],
      // Keep nested door behavior rule cube in sync if user edits the parent door directly
      children: cube.children.map((ch) =>
        ch.templateId === 'func.door_behavior' ||
        ch.components?.some((c) => c.type === 'door_lock')
          ? {
              ...ch,
              props: { ...ch.props, doorMode: mode },
              components: upsertCubeComponent(ch.components, { type: 'door_lock', mode }),
              logicChains: [nextChain],
            }
          : ch
      ),
    }));
    onDiscoveryEvent?.('inspect_door');
  };

  const effectiveDoorMode: DoorMode = resolveDoorMode(inspected);
  const eventOptions = getEventOptions();
  const conditionOptions = getConditionOptions();
  const actionOptions = getActionOptions();

  return (
    <div className="flex flex-col gap-4 bg-white rounded-2xl border border-slate-200 p-4 h-full overflow-y-auto">
      {/* Breadcrumb Nesting Trail */}
      <div>
        <div className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-indigo-600" />
          <span>Уровень вложения ({breadcrumbPath.length})</span>
        </div>
        <nav aria-label="Вложенность кубика" className="flex flex-wrap items-center gap-1 text-xs">
          {breadcrumbPath.map((node, idx) => {
            const isLast = idx === breadcrumbPath.length - 1;
            return (
              <React.Fragment key={node.uid}>
                {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                <button
                  type="button"
                  onClick={() => onSelectInspect(node.uid)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer truncate max-w-[140px] ${
                    isLast
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {node.name}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Selected Cube Header */}
      <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
        <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 cube-bevel flex items-center justify-center shrink-0">
          <CubeVisualIcon visual={inspected.visual} size={36} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-slate-900 truncate">{inspected.name}</h3>
          <div className="text-xs text-slate-500 mt-0.5">
            <span className={roleMeta.text}>{roleMeta.label}</span>
            <span aria-hidden="true"> · </span>
            <span>
              {inspected.children.length > 0
                ? `${inspected.children.length} влож.`
                : 'Простой кубик'}
            </span>
          </div>
          {inspected.description && (
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{inspected.description}</p>
          )}
        </div>
      </div>

      {/* Door Secret Switcher (Cycle 2) */}
      {(inspected.templateId === 'obj.door' || inspected.templateId === 'func.door_behavior') && (
        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
          <div className="text-xs font-bold text-amber-900 mb-1">
            Секрет кубика: как открывается дверь?
          </div>
          <p className="text-xs text-amber-800 mb-2.5">
            Выбери одно из трёх скрытых поведений прямо внутри двери:
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {[
              { id: 'key' as DoorMode, label: 'Открывается золотым ключом' },
              { id: 'touch' as DoorMode, label: 'Открывается при касании' },
              { id: 'stars' as DoorMode, label: 'Открывается за 3 звезды' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleUpdateDoorMode(opt.id)}
                className={`text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  effectiveDoorMode === opt.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-white text-slate-700 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Context Properties */}
      {inspected.templateId === 'obj.spikes' && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900">Режим шипов</div>
            <div className="text-xs text-slate-500">
              {inspected.props.hazard ? 'Опасны (отнимают сердце)' : 'Безопасный декор'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playSnap();
              onUpdateCube(inspected.uid, (c) => ({
                ...c,
                props: { ...c.props, hazard: !c.props.hazard },
              }));
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              inspected.props.hazard
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {inspected.props.hazard ? 'Опасные' : 'Безопасные'}
          </button>
        </div>
      )}

      {inspected.props.isHero && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col gap-3">
          <div className="text-xs font-bold text-slate-900">Характеристики героя</div>
          <label className="flex flex-col gap-1 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Скорость бега</span>
              <span className="font-mono-nums font-bold text-slate-900">
                {inspected.props.speed ?? 230}
              </span>
            </div>
            <input
              type="range"
              min={140}
              max={360}
              step={10}
              value={inspected.props.speed ?? 230}
              onChange={(e) => {
                const speedVal = Number(e.target.value);
                onUpdateCube(inspected.uid, (c) => ({
                  ...c,
                  props: { ...c.props, speed: speedVal },
                  components: upsertCubeComponent(c.components, {
                    type: 'movement',
                    speed: speedVal,
                    trailColor: c.props.trailColor,
                  }),
                }));
              }}
              className="accent-blue-600 cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Сила прыжка</span>
              <span className="font-mono-nums font-bold text-slate-900">
                {inspected.props.jumpForce ?? 500}
              </span>
            </div>
            <input
              type="range"
              min={380}
              max={660}
              step={10}
              value={inspected.props.jumpForce ?? 500}
              onChange={(e) => {
                const jumpVal = Number(e.target.value);
                onUpdateCube(inspected.uid, (c) => ({
                  ...c,
                  props: { ...c.props, jumpForce: jumpVal },
                  components: upsertCubeComponent(c.components, {
                    type: 'jump',
                    force: jumpVal,
                  }),
                  children: c.children.map((ch) =>
                    ch.templateId === 'func.jump'
                      ? {
                          ...ch,
                          props: { ...ch.props, jumpForce: jumpVal },
                          components: upsertCubeComponent(ch.components, {
                            type: 'jump',
                            force: jumpVal,
                          }),
                        }
                      : ch
                  ),
                }));
              }}
              className="accent-blue-600 cursor-pointer"
            />
          </label>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">Здоровье (сердца)</span>
            <div className="flex items-center gap-1">
              {[2, 3, 4, 5].map((hpVal) => (
                <button
                  key={hpVal}
                  type="button"
                  onClick={() => {
                    sound.playSnap();
                    onUpdateCube(inspected.uid, (c) => ({
                      ...c,
                      props: { ...c.props, hp: hpVal },
                      components: upsertCubeComponent(c.components, {
                        type: 'health',
                        maxHp: hpVal,
                      }),
                      children: c.children.map((ch) =>
                        ch.templateId === 'func.health'
                          ? {
                              ...ch,
                              props: { ...ch.props, hp: hpVal },
                              components: upsertCubeComponent(ch.components, {
                                type: 'health',
                                maxHp: hpVal,
                              }),
                            }
                          : ch
                      ),
                    }));
                  }}
                  className={`w-7 h-7 rounded-lg font-mono-nums text-xs font-bold cursor-pointer ${
                    (inspected.props.hp ?? 3) === hpVal
                      ? 'bg-rose-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {hpVal}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {inspected.props.isEnemy && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-900">Движение монстра</div>
            <div className="text-xs text-slate-500">
              {inspected.props.moving ? 'Патрулирует туда-сюда' : 'Стоит на месте'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playSnap();
              onUpdateCube(inspected.uid, (c) => ({
                ...c,
                props: { ...c.props, moving: !c.props.moving },
              }));
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              inspected.props.moving
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {inspected.props.moving ? 'Ходит' : 'Стоит'}
          </button>
        </div>
      )}

      {inspected.role === 'scene' && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col gap-2.5">
          <div className="text-xs font-bold text-slate-900">Мир и физика сцены</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'meadow', label: 'Луг' },
                { id: 'forest', label: 'Лес' },
                { id: 'space', label: 'Космос' },
                { id: 'dungeon', label: 'Лабиринт' },
              ] as Array<{ id: SkyTheme; label: string }>
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  sound.playSnap();
                  onUpdateCube(inspected.uid, (c) => ({
                    ...c,
                    visual: th.id,
                    props: {
                      ...c.props,
                      skyTheme: th.id,
                      gravity: th.id === 'space' ? 0.65 : th.id === 'dungeon' ? 0 : 1,
                    },
                  }));
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  inspected.props.skyTheme === th.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Гравитация</span>
              <span className="font-mono-nums font-bold text-slate-900">
                {(inspected.props.gravity ?? 1).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.4}
              step={0.05}
              value={inspected.props.gravity ?? 1}
              onChange={(e) =>
                onUpdateCube(inspected.uid, (c) => ({
                  ...c,
                  props: { ...c.props, gravity: Number(e.target.value) },
                }))
              }
              className="accent-sky-600 cursor-pointer"
            />
          </label>
        </div>
      )}

      {inspected.role === 'mechanic' && (
        <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3 flex flex-col gap-2">
          <div className="text-xs font-bold text-indigo-950">Режим игры (Механика)</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'platformer', label: 'Платформер' },
                { id: 'maze', label: 'Лабиринт' },
                { id: 'runner', label: 'Авто-раннер' },
                { id: 'space', label: 'Космо-полёт' },
              ] as Array<{ id: MechanicMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  sound.playSnap();
                  onUpdateCube(inspected.uid, (c) => ({
                    ...c,
                    props: {
                      ...c.props,
                      mechanicMode: m.id,
                      autoRun: m.id === 'runner',
                      gravity: m.id === 'maze' ? 0 : m.id === 'space' ? 0.35 : 1,
                    },
                  }));
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  (inspected.props.mechanicMode ?? 'platformer') === m.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-indigo-200 text-slate-700 hover:bg-indigo-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Nested Cubes Section */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900">
            Внутри этого кубика ({nestedParts.length})
          </h4>
          <button
            type="button"
            onClick={() => setShowAddChild((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Вложить кубик
          </button>
        </div>

        {gridPlacedCount > 0 && (
          <div className="text-xs text-slate-500">
            На игровом поле расставлено объектов: {gridPlacedCount} · Нажми на любой из них в режиме «Открыть»
          </div>
        )}

        {showAddChild && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 flex flex-col gap-1.5">
            <div className="text-xs font-semibold text-blue-900">Выбери кубик для вложения:</div>
            <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto">
              {NESTABLE_IDS.map((tplId) => {
                const tpl = CUBE_CATALOG.find((t) => t.id === tplId);
                if (!tpl) return null;
                const isUnlocked = unlockedIds.includes(tpl.id);
                const cycle = wouldCreateCycle(rootCube, inspected.uid, tpl.id);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!isUnlocked || cycle}
                    onClick={() => handleAddNestedChild(tpl.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                      !isUnlocked || cycle
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : 'bg-white hover:bg-blue-100 text-slate-800 cursor-pointer border border-slate-200'
                    }`}
                  >
                    <CubeVisualIcon visual={tpl.visual} size={20} />
                    <span className="font-medium flex-1 truncate">{tpl.name}</span>
                    {!isUnlocked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                    {cycle && <span className="text-[11px]">цикл</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {nestedParts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500 text-center">
            Внутри пока пусто. Можно вложить способность или правило.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {nestedParts.map((child) => {
              const meta = ROLE_META[child.role];
              return (
                <div
                  key={child.uid}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    <CubeVisualIcon visual={child.visual} size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{child.name}</div>
                    <div className="text-[11px] text-slate-500">
                      <span className={meta.text}>{meta.label}</span>
                      {child.children.length > 0 && ` · ${child.children.length} влож.`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDiveIn(child.uid, child.templateId)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                    title="Открыть этот кубик изнутри"
                  >
                    Открыть
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                  {inspected.uid !== rootCube.uid && (
                    <button
                      type="button"
                      onClick={() => handleRemoveChild(child.uid)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      aria-label="Убрать вложенный кубик"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Magnetic Cube Logic Connectors */}
      <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900">
            Магнитные грани ({inspected.logicChains.length})
          </h4>
          <button
            type="button"
            onClick={handleAddLogicChain}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Новая связка
          </button>
        </div>

        {inspected.logicChains.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500 text-center">
            Добавь магнитную связку «Когда → Если → Сделать», чтобы задать любое поведение!
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {inspected.logicChains.map((chain) => (
              <div
                key={chain.uid}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Магнитная цепочка
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playSnap();
                      onUpdateCube(inspected.uid, (c) => ({
                        ...c,
                        logicChains: c.logicChains.filter((l) => l.uid !== chain.uid),
                      }));
                    }}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Удалить связку"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Yellow Event Port */}
                <div className="flex items-center gap-2 rounded-lg bg-amber-100/90 border border-amber-300 px-2.5 py-1.5 cube-bevel">
                  <Zap className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <select
                    value={chain.event.code}
                    onChange={(e) => {
                      const code = e.target.value as EventId;
                      const found = eventOptions.find((o) => o.code === code) ?? eventOptions[0];
                      sound.playSnap();
                      onUpdateCube(inspected.uid, (c) => ({
                        ...c,
                        logicChains: c.logicChains.map((l) =>
                          l.uid === chain.uid
                            ? { ...l, event: { ...l.event, code: found.code, label: found.label } }
                            : l
                        ),
                      }));
                    }}
                    className="bg-transparent text-xs font-bold text-amber-950 w-full outline-none cursor-pointer"
                  >
                    {eventOptions.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Red Condition Port */}
                <div className="flex items-center gap-2 rounded-lg bg-rose-100/90 border border-rose-300 px-2.5 py-1.5 cube-bevel">
                  <HelpCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  <select
                    value={chain.condition.code}
                    onChange={(e) => {
                      const code = e.target.value as ConditionId;
                      const found =
                        conditionOptions.find((o) => o.code === code) ?? conditionOptions[0];
                      sound.playSnap();
                      onUpdateCube(inspected.uid, (c) => ({
                        ...c,
                        logicChains: c.logicChains.map((l) =>
                          l.uid === chain.uid
                            ? {
                                ...l,
                                condition: {
                                  ...l.condition,
                                  code: found.code,
                                  label: found.label,
                                },
                              }
                            : l
                        ),
                      }));
                    }}
                    className="bg-transparent text-xs font-bold text-rose-950 w-full outline-none cursor-pointer"
                  >
                    {conditionOptions.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Blue Action Ports */}
                {chain.actions.map((act, idx) => (
                  <div
                    key={act.uid}
                    className="flex items-center gap-2 rounded-lg bg-blue-100/90 border border-blue-300 px-2.5 py-1.5 cube-bevel"
                  >
                    <Play className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <select
                      value={act.code}
                      onChange={(e) => {
                        const code = e.target.value as ActionId;
                        const found =
                          actionOptions.find((o) => o.code === code) ?? actionOptions[0];
                        sound.playSnap();
                        onUpdateCube(inspected.uid, (c) => ({
                          ...c,
                          logicChains: c.logicChains.map((l) =>
                            l.uid === chain.uid
                              ? {
                                  ...l,
                                  actions: l.actions.map((a, i) =>
                                    i === idx
                                      ? { ...a, code: found.code, label: found.label }
                                      : a
                                  ),
                                }
                              : l
                          ),
                        }));
                      }}
                      className="bg-transparent text-xs font-bold text-blue-950 w-full outline-none cursor-pointer"
                    >
                      {actionOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    sound.playSnap();
                    onUpdateCube(inspected.uid, (c) => ({
                      ...c,
                      logicChains: c.logicChains.map((l) =>
                        l.uid === chain.uid
                          ? {
                              ...l,
                              actions: [
                                ...l.actions,
                                {
                                  uid: nextUid('ac'),
                                  kind: 'action',
                                  code: 'play_sound',
                                  label: 'Проиграть звук',
                                },
                              ],
                            }
                          : l
                      ),
                    }));
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 text-left px-1 cursor-pointer"
                >
                  + Примагнитить ещё действие
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
