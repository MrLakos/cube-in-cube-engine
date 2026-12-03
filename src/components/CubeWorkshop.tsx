import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Wrench,
  Eraser,
  Paintbrush,
  Search,
  Save,
  Volume2,
  VolumeX,
  Trash2,
  Layers,
  Lock,
  Undo2,
  RotateCcw,
  Plus,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  CubeInstance,
  CubeRole,
  GamePackage,
  ROLE_META,
  cloneCube,
  updateCubeByUid,
} from '../engine/types';
import { CUBE_CATALOG, instantiateCube } from '../engine/catalog';
import { CubeVisualIcon } from './CubeVisualIcon';
import { GameRuntimeCanvas, GameplayMilestone } from '../engine/GameRuntimeCanvas';
import { NestedCubeInspector } from './NestedCubeInspector';
import { sound } from '../engine/sound';

interface CubeWorkshopProps {
  activeGame: GamePackage;
  baselineRootCube: CubeInstance;
  sessionKey: string;
  unlockedIds: string[];
  onChangeGame: (updated: GamePackage) => void;
  onSaveToShowcase: (game: GamePackage) => void;
  onMilestone: (milestone: GameplayMilestone) => void;
  onDiscoveryEvent: (event: 'inspect_cube' | 'inspect_door' | 'add_logic' | 'cubes_10') => void;
}

type EditorTool = 'place' | 'erase' | 'inspect';

interface ValidationIssue {
  id: string;
  levelIndex: number;
  levelName: string;
  title: string;
  hint: string;
  fixRole?: CubeRole;
  fixTemplateId?: string;
  fixButtonLabel?: string;
  canAutoPlace?: boolean;
}

const GRID_COLS = 20;
const GRID_ROWS = 12;

export const CubeWorkshop: React.FC<CubeWorkshopProps> = ({
  activeGame,
  baselineRootCube,
  sessionKey,
  unlockedIds,
  onChangeGame,
  onSaveToShowcase,
  onMilestone,
  onDiscoveryEvent,
}) => {
  const [mode, setMode] = useState<'build' | 'play'>('build');
  const [roleFilter, setRoleFilter] = useState<'all' | CubeRole>('all');
  const [tool, setTool] = useState<EditorTool>('place');
  const [brushId, setBrushId] = useState<string>('obj.platform');
  const [inspectedUid, setInspectedUid] = useState<string>(activeGame.rootCube.uid);
  const [activeLevelIndex, setActiveLevelIndex] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(sound.muted);
  const [isPainting, setIsPainting] = useState(false);

  // Undo History Stack (for Ctrl+Z)
  const [undoStack, setUndoStack] = useState<CubeInstance[]>([]);
  const strokeSavedRef = useRef(false);

  // Pre-save validation modal state
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[] | null>(null);

  // Reset local editor state when a brand-new game session opens
  useEffect(() => {
    setUndoStack([]);
    setActiveLevelIndex(0);
    setInspectedUid(activeGame.rootCube.uid);
    setValidationIssues(null);
  }, [sessionKey]);

  const rootCube = activeGame.rootCube;
  const scenes = rootCube.children.filter((c) => c.role === 'scene');
  const safeLevelIdx = Math.min(activeLevelIndex, Math.max(0, scenes.length - 1));
  const sceneCube = scenes[safeLevelIdx] ?? rootCube;
  const mechCube = rootCube.children.find((c) => c.role === 'mechanic') ?? rootCube;

  const gridItems = sceneCube.children.filter(
    (c) => typeof c.gridX === 'number' && typeof c.gridY === 'number'
  );

  // Sync inspectedUid if user switches or undoes
  const currentPathExists =
    inspectedUid === rootCube.uid ||
    rootCube.children.some(
      (c) =>
        c.uid === inspectedUid ||
        c.children.some(
          (g) => g.uid === inspectedUid || g.children.some((gg) => gg.uid === inspectedUid)
        )
    );
  const safeInspectedUid = currentPathExists ? inspectedUid : rootCube.uid;

  const pushUndoSnapshot = (snapshot: CubeInstance) => {
    setUndoStack((prev) => [...prev.slice(-39), cloneCube(snapshot, true)]);
  };

  const updateRootTree = (
    updater: (root: CubeInstance) => CubeInstance,
    recordUndo = true
  ) => {
    if (recordUndo) {
      pushUndoSnapshot(rootCube);
    }
    const nextRoot = updater(rootCube);
    onChangeGame({
      ...activeGame,
      title: nextRoot.name,
      rootCube: nextRoot,
    });
  };

  const handleUpdateTargetCube = (
    targetUid: string,
    updater: (cube: CubeInstance) => CubeInstance
  ) => {
    updateRootTree((root) => updateCubeByUid(root, targetUid, updater), true);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    sound.playSnap();
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    onChangeGame({
      ...activeGame,
      title: previous.name,
      rootCube: previous,
    });
  };

  const handleRestoreOriginal = () => {
    sound.playSnap();
    pushUndoSnapshot(rootCube);
    const restored = cloneCube(baselineRootCube, false);
    setActiveLevelIndex(0);
    setInspectedUid(restored.uid);
    onChangeGame({
      ...activeGame,
      title: restored.name,
      rootCube: restored,
    });
  };

  // Keyboard Ctrl+Z / Cmd+Z handler
  const undoRef = useRef(handleUndo);
  undoRef.current = handleUndo;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Multi-Level Management
  const handleAddNextLevel = () => {
    sound.playUnlock();
    const nextNumber = scenes.length + 1;
    const baseTheme = sceneCube.props.skyTheme ?? 'meadow';
    const baseTplId =
      baseTheme === 'space'
        ? 'scene.space'
        : baseTheme === 'forest'
          ? 'scene.forest'
          : baseTheme === 'dungeon'
            ? 'scene.dungeon'
            : 'scene.meadow';

    // Carry over hero template from current level if present, else default cat
    const currentHero = gridItems.find((g) => g.props.isHero);
    const heroTplId = currentHero?.templateId ?? 'char.cat';

    const starterItems: CubeInstance[] = [
      instantiateCube(heroTplId, { gridX: 1, gridY: 9 }),
      instantiateCube('obj.star', { gridX: 8, gridY: 8 }),
      instantiateCube('obj.coin', { gridX: 11, gridY: 8 }),
      instantiateCube('obj.finish', { gridX: 18, gridY: 9 }),
    ];
    for (let x = 0; x < GRID_COLS; x++) {
      starterItems.push(instantiateCube('obj.platform', { gridX: x, gridY: 11 }));
    }

    const newScene = instantiateCube(baseTplId, {
      name: `Уровень ${nextNumber}`,
      children: starterItems,
    });

    updateRootTree((root) => ({
      ...root,
      children: [...root.children, newScene],
    }));
    setActiveLevelIndex(scenes.length);
    setInspectedUid(newScene.uid);
  };

  const handleRemoveLevel = (idxToRemove: number) => {
    if (scenes.length <= 1) return;
    sound.playSnap();
    const targetScene = scenes[idxToRemove];
    if (!targetScene) return;
    updateRootTree((root) => ({
      ...root,
      children: root.children.filter((c) => c.uid !== targetScene.uid),
    }));
    setActiveLevelIndex((curr) => Math.max(0, curr >= idxToRemove ? curr - 1 : curr));
  };

  const handlePaletteSelect = (tplId: string) => {
    const tpl = CUBE_CATALOG.find((c) => c.id === tplId);
    if (!tpl || !unlockedIds.includes(tpl.id)) return;
    sound.playSnap();

    if (tpl.role === 'scene') {
      updateRootTree((root) => ({
        ...root,
        children: root.children.map((c) =>
          c.uid === sceneCube.uid
            ? {
                ...c,
                templateId: tpl.id,
                name: c.name.startsWith('Уровень ') ? c.name : tpl.name,
                visual: tpl.visual,
                props: { ...c.props, ...tpl.defaultProps },
              }
            : c
        ),
      }));
      setInspectedUid(sceneCube.uid);
      return;
    }

    if (tpl.role === 'mechanic') {
      updateRootTree((root) => ({
        ...root,
        props: { ...root.props, ...tpl.defaultProps },
        children: root.children.map((c) =>
          c.uid === mechCube.uid
            ? {
                ...c,
                templateId: tpl.id,
                name: tpl.name,
                visual: tpl.visual,
                props: { ...tpl.defaultProps },
              }
            : c
        ),
      }));
      setInspectedUid(mechCube.uid);
      return;
    }

    if (!tpl.placeableOnGrid && tpl.role === 'function') {
      const hero = gridItems.find((g) => g.props.isHero);
      if (hero) {
        const already = hero.children.some((ch) => ch.templateId === tpl.id);
        if (!already) {
          const abilityCube = instantiateCube(tpl.id);
          handleUpdateTargetCube(hero.uid, (h) => ({
            ...h,
            children: [...h.children, abilityCube],
          }));
        }
        setInspectedUid(hero.uid);
      }
      return;
    }

    if (tpl.placeableOnGrid) {
      setBrushId(tpl.id);
      setTool('place');
    }
  };

  const handleCellAction = (x: number, y: number, forceErase = false, isDragContinue = false) => {
    const existing = gridItems.find((g) => g.gridX === x && g.gridY === y);

    if (forceErase || tool === 'erase') {
      if (!existing) return;
      sound.playSnap();
      const recordUndo = !isDragContinue || !strokeSavedRef.current;
      strokeSavedRef.current = true;
      updateRootTree(
        (root) =>
          updateCubeByUid(root, sceneCube.uid, (sc) => ({
            ...sc,
            children: sc.children.filter((c) => c.uid !== existing.uid),
          })),
        recordUndo
      );
      return;
    }

    if (tool === 'inspect') {
      if (existing) {
        sound.playSnap();
        setInspectedUid(existing.uid);
        if (existing.templateId === 'obj.door') {
          onDiscoveryEvent('inspect_door');
        } else {
          onDiscoveryEvent('inspect_cube');
        }
      }
      return;
    }

    const tpl = CUBE_CATALOG.find((c) => c.id === brushId);
    if (!tpl || !tpl.placeableOnGrid) return;
    if (existing && existing.templateId === tpl.id) return;

    sound.playSnap();
    const newCube = instantiateCube(tpl.id, { gridX: x, gridY: y });
    const recordUndo = !isDragContinue || !strokeSavedRef.current;
    strokeSavedRef.current = true;

    updateRootTree(
      (root) =>
        updateCubeByUid(root, sceneCube.uid, (sc) => {
          let filtered = sc.children.filter((c) => !(c.gridX === x && c.gridY === y));
          if (tpl.defaultProps.isHero) {
            filtered = filtered.filter((c) => !c.props.isHero);
          }
          const nextChildren = [...filtered, newCube];
          const gridCount = nextChildren.filter((c) => typeof c.gridX === 'number').length;
          if (gridCount >= 10) {
            onDiscoveryEvent('cubes_10');
          }
          return {
            ...sc,
            children: nextChildren,
          };
        }),
      recordUndo
    );

    setInspectedUid(newCube.uid);
  };

  const handleClearGrid = () => {
    sound.playSnap();
    const hero = instantiateCube('char.cat', { gridX: 1, gridY: 9 });
    const floor: CubeInstance[] = [];
    for (let x = 0; x < GRID_COLS; x++) {
      floor.push(instantiateCube('obj.platform', { gridX: x, gridY: 11 }));
    }
    handleUpdateTargetCube(sceneCube.uid, (sc) => ({
      ...sc,
      children: [...sc.children.filter((c) => typeof c.gridX !== 'number'), hero, ...floor],
    }));
    setInspectedUid(hero.uid);
  };

  // Pre-save Validation (Hero + Win Condition + Door/Key/Stars/Portal Playability)
  const validateGameBeforeSave = (): ValidationIssue[] => {
    const issues: ValidationIssue[] = [];
    const checkScenes = scenes.length > 0 ? scenes : [sceneCube];

    checkScenes.forEach((sc, idx) => {
      const levelLabel = `Уровень ${idx + 1}`;
      const items = sc.children.filter(
        (c) => typeof c.gridX === 'number' && typeof c.gridY === 'number'
      );

      // 1. Check Hero
      const hasHero = items.some((c) => c.props.isHero || (c.role === 'character' && !c.props.isEnemy));
      if (!hasHero) {
        issues.push({
          id: `no-hero-${idx}`,
          levelIndex: idx,
          levelName: levelLabel,
          title: `На «${levelLabel}» не выбран главный персонаж`,
          hint: 'Без героя игрок не сможет двигаться! Найти персонажей (Котёнок, Рыцарь, Робот) можно слева во вкладке «Герои».',
          fixRole: 'character',
          fixTemplateId: 'char.cat',
          fixButtonLabel: 'Выбрать Котёнка в палитре',
          canAutoPlace: true,
        });
      }

      // 2. Check Win Condition (Finish flag or win_level logic chain)
      const hasWinCondition = items.some(
        (c) =>
          c.templateId === 'obj.finish' ||
          c.logicChains.some((lc) => lc.actions.some((a) => a.code === 'win_level'))
      );
      if (!hasWinCondition) {
        issues.push({
          id: `no-win-${idx}`,
          levelIndex: idx,
          levelName: levelLabel,
          title: `На «${levelLabel}» нет условия победы`,
          hint: 'Уровень невозможно пройти до конца! Поставь кубик «Финиш» (находится во вкладке «Объекты») или добавь действие «Победа в уровне» в магнитные грани любого объекта.',
          fixRole: 'object',
          fixTemplateId: 'obj.finish',
          fixButtonLabel: 'Выбрать «Финиш» в палитре',
          canAutoPlace: true,
        });
      }

      // 3. Check Locked Door vs Key / Stars
      const doors = items.filter((c) => c.templateId === 'obj.door');
      const needsKeyDoor = doors.some((d) => {
        const rule = d.children.find((ch) => ch.templateId === 'func.door_behavior');
        const modeVal = rule?.props.doorMode ?? d.props.doorMode ?? 'key';
        return modeVal === 'key';
      });
      const hasKey = items.some(
        (c) =>
          c.templateId === 'obj.key' ||
          c.logicChains.some((lc) => lc.actions.some((a) => a.code === 'collect_key'))
      );
      if (needsKeyDoor && !hasKey) {
        issues.push({
          id: `door-no-key-${idx}`,
          levelIndex: idx,
          levelName: levelLabel,
          title: `На «${levelLabel}» стоит Дверь, но нет Золотого ключа`,
          hint: 'Дверь настроена на открытие ключом. Возьми «Золотой ключ» во вкладке «Объекты» или открой Дверь изнутри и переключи её на открытие при касании.',
          fixRole: 'object',
          fixTemplateId: 'obj.key',
          fixButtonLabel: 'Выбрать «Золотой ключ»',
          canAutoPlace: true,
        });
      }

      const needsStarsDoor = doors.some((d) => {
        const rule = d.children.find((ch) => ch.templateId === 'func.door_behavior');
        const modeVal = rule?.props.doorMode ?? d.props.doorMode;
        return modeVal === 'stars';
      });
      const starCount = items.filter((c) => c.templateId === 'obj.star').length;
      if (needsStarsDoor && starCount < 3) {
        issues.push({
          id: `door-no-stars-${idx}`,
          levelIndex: idx,
          levelName: levelLabel,
          title: `На «${levelLabel}» Дверь требует 3 звезды (сейчас ${starCount})`,
          hint: 'Поставь на уровень ещё звёздочек из вкладки «Объекты», чтобы дверь смогла открыться.',
          fixRole: 'object',
          fixTemplateId: 'obj.star',
          fixButtonLabel: 'Выбрать «Звезда» в палитре',
          canAutoPlace: false,
        });
      }

      // 4. Check Single Portal without pair
      const portalCount = items.filter((c) => c.templateId === 'obj.portal').length;
      if (portalCount === 1) {
        issues.push({
          id: `single-portal-${idx}`,
          levelIndex: idx,
          levelName: levelLabel,
          title: `На «${levelLabel}» только 1 Портал`,
          hint: 'Чтобы телепорт работал, на поле должно быть хотя бы 2 Портала! Добавь второй из вкладки «Объекты».',
          fixRole: 'object',
          fixTemplateId: 'obj.portal',
          fixButtonLabel: 'Выбрать «Портал» в палитре',
          canAutoPlace: false,
        });
      }
    });

    return issues;
  };

  const handleSaveClick = () => {
    const issues = validateGameBeforeSave();
    if (issues.length > 0) {
      sound.playHurt();
      setValidationIssues(issues);
      return;
    }
    sound.playWin();
    onSaveToShowcase(activeGame);
  };

  const handleFixFocusPalette = (issue: ValidationIssue) => {
    sound.playSnap();
    setMode('build');
    setActiveLevelIndex(issue.levelIndex);
    if (issue.fixRole) setRoleFilter(issue.fixRole);
    if (issue.fixTemplateId) {
      setBrushId(issue.fixTemplateId);
      setTool('place');
    }
    setValidationIssues(null);
  };

  const handleAutoPlaceFix = (issue: ValidationIssue) => {
    if (!issue.fixTemplateId) return;
    const targetScene = scenes[issue.levelIndex] ?? sceneCube;
    const items = targetScene.children.filter(
      (c) => typeof c.gridX === 'number' && typeof c.gridY === 'number'
    );

    // Find a free non-solid spot above floor
    let fx = issue.fixTemplateId === 'obj.finish' ? 18 : issue.fixTemplateId === 'obj.key' ? 10 : 1;
    let fy = 9;
    outer: for (let y = 9; y >= 2; y--) {
      for (let xOffset = 0; xOffset < GRID_COLS; xOffset++) {
        const tryX = (fx + xOffset) % GRID_COLS;
        const occupied = items.some((g) => g.gridX === tryX && g.gridY === y);
        if (!occupied) {
          fx = tryX;
          fy = y;
          break outer;
        }
      }
    }

    sound.playSnap();
    const newCube = instantiateCube(issue.fixTemplateId, { gridX: fx, gridY: fy });
    updateRootTree((root) =>
      updateCubeByUid(root, targetScene.uid, (sc) => ({
        ...sc,
        children: [...sc.children, newCube],
      }))
    );
    setActiveLevelIndex(issue.levelIndex);
    setInspectedUid(newCube.uid);
    setValidationIssues((prev) => (prev ? prev.filter((it) => it.id !== issue.id) : null));
  };

  const paletteCubes = CUBE_CATALOG.filter((c) => {
    if (
      c.id.startsWith('part.') ||
      c.id.startsWith('sub.') ||
      c.id === 'func.door_behavior' ||
      c.id === 'func.patrol' ||
      c.id === 'func.health'
    ) {
      return false;
    }
    if (roleFilter === 'all') return true;
    return c.role === roleFilter;
  });

  const sceneBgClass: Record<string, string> = {
    meadow: 'bg-sky-100/80',
    forest: 'bg-emerald-950/90',
    space: 'bg-indigo-950',
    dungeon: 'bg-slate-800',
  };
  const currentTheme = sceneCube.props.skyTheme ?? 'meadow';

  return (
    <div
      className="flex flex-col gap-4"
      onPointerUp={() => {
        setIsPainting(false);
        strokeSavedRef.current = false;
      }}
      onPointerLeave={() => {
        setIsPainting(false);
        strokeSavedRef.current = false;
      }}
    >
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <input
            type="text"
            value={rootCube.name}
            onChange={(e) => {
              const val = e.target.value;
              updateRootTree((r) => ({ ...r, name: val }), false);
            }}
            aria-label="Название игры"
            className="font-display text-lg font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={() => {
              sound.playSnap();
              setInspectedUid(rootCube.uid);
              onDiscoveryEvent('inspect_cube');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Разобрать игру
          </button>
        </div>

        {/* Mode Switch & History / Save Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                sound.playSnap();
                setMode('build');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'build'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Собирать
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playSnap();
                setMode('play');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'play'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              Играть
            </button>
          </div>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Отменить последнее действие (Ctrl+Z)"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
              undoStack.length === 0
                ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            Отменить
          </button>

          <button
            type="button"
            onClick={handleRestoreOriginal}
            title="Восстановить исходное состояние игры"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Восстановить исходное
          </button>

          <button
            type="button"
            onClick={() => {
              sound.muted = !muted;
              setMuted(sound.muted);
            }}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleClearGrid}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Очистить уровень
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Сохранить в Витрину
          </button>
        </div>
      </div>

      {/* Multi-Level Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 mr-1">Уровни игры:</span>
          {scenes.map((sc, idx) => {
            const active = idx === safeLevelIdx;
            return (
              <div key={sc.uid} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    sound.playSnap();
                    setActiveLevelIndex(idx);
                    setInspectedUid(sc.uid);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>Уровень {idx + 1}</span>
                </button>
                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLevel(idx)}
                    className="ml-0.5 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title={`Удалить Уровень ${idx + 1}`}
                    aria-label={`Удалить Уровень ${idx + 1}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleAddNextLevel}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Добавить следующий уровень
          </button>
        </div>
        <div className="text-xs text-slate-500">
          Ctrl+Z отменяет последнее действие
        </div>
      </div>

      {/* Main 3-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Collectible Cube Palette */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Кубики коллекции</h2>
            <span className="text-xs font-mono-nums text-slate-500">
              {unlockedIds.length}/{CUBE_CATALOG.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'character', label: 'Герои' },
                { id: 'object', label: 'Объекты' },
                { id: 'scene', label: 'Сцены' },
                { id: 'function', label: 'Навыки' },
                { id: 'mechanic', label: 'Игры' },
              ] as Array<{ id: 'all' | CubeRole; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                  roleFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 max-h-[540px] overflow-y-auto pr-0.5">
            {paletteCubes.map((tpl) => {
              const isUnlocked = unlockedIds.includes(tpl.id);
              const isSelectedBrush =
                (tpl.placeableOnGrid && brushId === tpl.id && tool === 'place') ||
                (tpl.role === 'scene' && sceneCube.templateId === tpl.id) ||
                (tpl.role === 'mechanic' && mechCube.templateId === tpl.id);
              const meta = ROLE_META[tpl.role];

              return (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => handlePaletteSelect(tpl.id)}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                    !isUnlocked
                      ? 'bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed'
                      : isSelectedBrush
                        ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500 cursor-pointer'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 cube-bevel flex items-center justify-center shrink-0 relative">
                    <CubeVisualIcon visual={tpl.visual} size={26} />
                    {!isUnlocked && (
                      <div className="absolute inset-0 bg-slate-900/40 rounded-lg flex items-center justify-center">
                        <Lock className="w-3.5 h-3.5 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{tpl.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {isUnlocked ? (
                        <span className={meta.text}>{meta.label}</span>
                      ) : (
                        tpl.unlockHint
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Grid Builder OR Live Game Runtime */}
        <section className="lg:col-span-6 flex flex-col gap-3">
          {mode === 'play' ? (
            <GameRuntimeCanvas
              key={`run_${safeLevelIdx}_${scenes.length}`}
              rootCube={rootCube}
              initialLevelIndex={safeLevelIdx}
              onMilestone={onMilestone}
              onBackToBuild={() => setMode('build')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {/* Tool Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTool('place')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      tool === 'place'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    Ставить кубик
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('erase')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      tool === 'erase'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Убрать
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('inspect')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      tool === 'inspect'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    Открыть кубик
                  </button>
                </div>
                <div className="text-xs text-slate-500">
                  Уровень {safeLevelIdx + 1} · {sceneCube.name} · {mechCube.name.replace('Механика: ', '')}
                </div>
              </div>

              {/* Interactive 20x12 Level Grid */}
              <div
                className={`relative rounded-2xl border border-slate-200 overflow-hidden shadow-sm select-none ${
                  sceneBgClass[currentTheme] ?? 'bg-sky-100'
                }`}
                onContextMenu={(e) => e.preventDefault()}
              >
                <div
                  className="grid w-full aspect-[5/3]"
                  style={{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: GRID_ROWS }).map((_, y) =>
                    Array.from({ length: GRID_COLS }).map((__, x) => {
                      const item = gridItems.find((g) => g.gridX === x && g.gridY === y);
                      const isInspected = item && item.uid === safeInspectedUid;
                      return (
                        <div
                          key={`${x}-${y}`}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            setIsPainting(true);
                            handleCellAction(x, y, e.button === 2, false);
                          }}
                          onPointerEnter={() => {
                            if (isPainting && tool !== 'inspect') {
                              handleCellAction(x, y, false, true);
                            }
                          }}
                          onDoubleClick={() => {
                            if (item) {
                              sound.playSnap();
                              setInspectedUid(item.uid);
                              onDiscoveryEvent(
                                item.templateId === 'obj.door' ? 'inspect_door' : 'inspect_cube'
                              );
                            }
                          }}
                          className={`border-[0.5px] flex items-center justify-center cursor-pointer transition-colors ${
                            currentTheme === 'space' || currentTheme === 'forest' || currentTheme === 'dungeon'
                              ? 'border-white/10 hover:bg-white/10'
                              : 'border-slate-900/10 hover:bg-white/40'
                          } ${isInspected ? 'ring-2 ring-inset ring-amber-400 bg-amber-300/20' : ''}`}
                          title={
                            item
                              ? `${item.name} (двойной клик — открыть изнутри)`
                              : 'Нажми, чтобы поставить кубик'
                          }
                        >
                          {item && (
                            <CubeVisualIcon
                              visual={item.visual}
                              size={28}
                              className="w-[82%] h-[82%] drop-shadow-sm"
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Подсказка: нажми «Открыть кубик» (или сделай двойной клик по любому кубику на поле), чтобы заглянуть внутрь и поменять его способности или магнитные связи.
              </p>
            </div>
          )}
        </section>

        {/* Right: Nested Cube Inspector */}
        <aside className="lg:col-span-3">
          <NestedCubeInspector
            rootCube={rootCube}
            inspectedUid={safeInspectedUid}
            unlockedIds={unlockedIds}
            onSelectInspect={setInspectedUid}
            onUpdateCube={handleUpdateTargetCube}
            onDiscoveryEvent={onDiscoveryEvent}
          />
        </aside>
      </div>

      {/* Pre-Save Playability & Hero Validation Modal */}
      {validationIssues && validationIssues.length > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Проверь игру перед сохранением</h3>
                  <p className="text-xs text-slate-500">
                    Мы нашли {validationIssues.length} {validationIssues.length === 1 ? 'момент' : 'момента'}, из-за которых игру может быть нельзя пройти
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setValidationIssues(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Закрыть проверку"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {validationIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 flex flex-col gap-2.5"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{issue.title}</div>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">{issue.hint}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {issue.fixButtonLabel && (
                      <button
                        type="button"
                        onClick={() => handleFixFocusPalette(issue)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        {issue.fixButtonLabel}
                      </button>
                    )}
                    {issue.canAutoPlace && issue.fixTemplateId && (
                      <button
                        type="button"
                        onClick={() => handleAutoPlaceFix(issue)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                      >
                        Поставить автоматически
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setValidationIssues(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold text-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                Вернуться и исправить
              </button>
              <button
                type="button"
                onClick={() => {
                  setValidationIssues(null);
                  sound.playWin();
                  onSaveToShowcase(activeGame);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Всё равно сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
