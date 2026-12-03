import React, { useEffect, useState } from 'react';
import {
  Play,
  Layers,
  ArrowRight,
  ChevronDown,
  X,
  Trophy,
  Compass,
} from 'lucide-react';
import {
  CUBE_CATALOG,
  STARTER_UNLOCKED_IDS,
  createMazeKeyGame,
  createRobotRunnerGame,
  createShowcaseGames,
  createSpaceKnightGame,
  createStarterCatGame,
  getTemplate,
} from './engine/catalog';
import {
  CubeRole,
  GamePackage,
  ROLE_META,
  cloneCube,
  nextUid,
} from './engine/types';
import { CubeWorkshop } from './components/CubeWorkshop';
import { CollectionView } from './components/CollectionView';
import { ShowcaseParkView } from './components/ShowcaseParkView';
import { GameRuntimeCanvas, GameplayMilestone } from './engine/GameRuntimeCanvas';
import { CubeVisualIcon } from './components/CubeVisualIcon';
import { sound } from './engine/sound';

type NavTab = 'ideas' | 'workshop' | 'collection' | 'showcase';

const STORAGE_UNLOCKED = 'kubomir_unlocked_v1';
const STORAGE_SAVED = 'kubomir_saved_v1';
const STORAGE_REACTIONS = 'kubomir_reactions_v1';

export default function App() {
  const [tab, setTab] = useState<NavTab>('ideas');

  const [starterGames] = useState<GamePackage[]>(() => [
    createStarterCatGame(),
    createSpaceKnightGame(),
    createMazeKeyGame(),
    createRobotRunnerGame(),
  ]);

  const [showcaseGames] = useState<GamePackage[]>(() => createShowcaseGames());

  const [activeGame, setActiveGame] = useState<GamePackage>(() => createStarterCatGame());
  const [baselineRootCube, setBaselineRootCube] = useState<GamePackage['rootCube']>(() =>
    cloneCube(activeGame.rootCube, true)
  );
  const [workshopSessionKey, setWorkshopSessionKey] = useState<string>('initial');
  const [quickPlayGame, setQuickPlayGame] = useState<GamePackage | null>(null);

  const [unlockedIds, setUnlockedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_UNLOCKED);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return Array.from(new Set([...STARTER_UNLOCKED_IDS, ...parsed]));
        }
      }
    } catch {
      // ignore storage parse error
    }
    return STARTER_UNLOCKED_IDS;
  });

  const [savedGames, setSavedGames] = useState<GamePackage[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_REACTIONS);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      'showcase-portals': 18,
      'showcase-springs': 24,
      'showcase-rocket': 15,
    };
  });

  const [toastCubeId, setToastCubeId] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_UNLOCKED, JSON.stringify(unlockedIds));
    } catch {
      // ignore
    }
  }, [unlockedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED, JSON.stringify(savedGames));
    } catch {
      // ignore
    }
  }, [savedGames]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REACTIONS, JSON.stringify(reactions));
    } catch {
      // ignore
    }
  }, [reactions]);

  const unlockCubes = (ids: string[]) => {
    setUnlockedIds((prev) => {
      const newly = ids.filter((id) => !prev.includes(id));
      if (newly.length === 0) return prev;
      sound.playUnlock();
      setToastCubeId(newly[0]);
      setTimeout(() => {
        setToastCubeId((curr) => (curr === newly[0] ? null : curr));
      }, 4500);
      return [...prev, ...newly];
    });
  };

  const handleMilestone = (milestone: GameplayMilestone) => {
    switch (milestone) {
      case 'win':
        unlockCubes(['char.rocket', 'part.body_rocket', 'mech.runner', 'func.jetpack', 'obj.spring']);
        break;
      case 'collect_5':
        unlockCubes(['func.double_jump']);
        break;
      case 'defeat_enemy':
        unlockCubes(['char.dragon']);
        break;
      case 'open_door':
        unlockCubes(['obj.chest']);
        break;
      case 'use_spring':
      case 'use_portal':
        unlockCubes(['func.speed_boost', 'mech.space_flight']);
        break;
    }
  };

  const handleDiscoveryEvent = (
    event: 'inspect_cube' | 'inspect_door' | 'add_logic' | 'cubes_10'
  ) => {
    if (event === 'inspect_door') {
      unlockCubes(['obj.portal']);
    } else if (event === 'inspect_cube') {
      unlockCubes(['scene.space', 'obj.laser_sword']);
    } else if (event === 'cubes_10') {
      unlockCubes(['obj.moving_platform']);
    } else if (event === 'add_logic') {
      unlockCubes(['func.magnet']);
    }
  };

  const handleOpenInWorkshop = (game: GamePackage) => {
    sound.playSnap();
    const cloned = cloneCube(game.rootCube, false);
    const baseline = cloneCube(game.rootCube, true);
    const sess = `draft_${Date.now()}`;
    setBaselineRootCube(baseline);
    setWorkshopSessionKey(sess);
    setActiveGame({
      ...game,
      id: sess,
      rootCube: cloned,
    });
    if (game.id === 'starter-space-knight') {
      unlockCubes(['obj.laser_sword', 'func.jetpack', 'scene.space']);
    }
    setTab('workshop');
  };

  const handleSaveToShowcase = (game: GamePackage) => {
    const savedCopy: GamePackage = {
      ...game,
      id: `saved_${Date.now()}`,
      title: game.rootCube.name || 'Моя игра из кубиков',
      subtitle: 'Создано в Мастерской Кубомира',
      author: 'Ты',
      rootCube: cloneCube(game.rootCube, false),
    };
    setSavedGames((prev) => [savedCopy, ...prev]);
    unlockCubes(['func.magnet']);
    setSaveBanner(`Игра «${savedCopy.title}» добавлена в Парк развлечений!`);
    setTimeout(() => setSaveBanner(null), 3500);
  };

  const handleDeleteSavedGame = (gameId: string) => {
    setSavedGames((prev) => prev.filter((g) => g.id !== gameId));
    setReactions((prev) => {
      if (!(gameId in prev)) return prev;
      const next = { ...prev };
      delete next[gameId];
      return next;
    });
  };

  const handleUseCubeFromCollection = (templateId: string) => {
    const tpl = getTemplate(templateId);
    const next = { ...activeGame, rootCube: cloneCube(activeGame.rootCube, false) };
    const scene = next.rootCube.children.find((c) => c.role === 'scene');
    if (scene && tpl.role === 'scene') {
      scene.templateId = tpl.id;
      scene.name = tpl.name;
      scene.visual = tpl.visual;
      scene.props = { ...scene.props, ...tpl.defaultProps };
    } else if (tpl.role === 'mechanic') {
      const mech = next.rootCube.children.find((c) => c.role === 'mechanic');
      if (mech) {
        mech.templateId = tpl.id;
        mech.name = tpl.name;
        mech.visual = tpl.visual;
        mech.props = { ...tpl.defaultProps };
      }
      next.rootCube.props = { ...next.rootCube.props, ...tpl.defaultProps };
    }
    setActiveGame(next);
    setTab('workshop');
  };

  const toastCube = toastCubeId ? getTemplate(toastCubeId) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setTab('ideas')}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Кубомир
          </button>

          {/* Zone 2: 4 single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {(
              [
                { id: 'ideas', label: 'Идеи игр' },
                { id: 'workshop', label: 'Мастерская' },
                { id: 'collection', label: 'Коллекция' },
                { id: 'showcase', label: 'Витрина' },
              ] as Array<{ id: NavTab; label: string }>
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-slate-900 border-blue-600 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setTab('workshop')}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Собрать игру
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {saveBanner && (
          <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-medium text-emerald-900 flex items-center justify-between">
            <span>{saveBanner}</span>
            <button
              type="button"
              onClick={() => setTab('showcase')}
              className="text-xs font-bold text-emerald-700 underline cursor-pointer"
            >
              Открыть Витрину
            </button>
          </div>
        )}

        {tab === 'ideas' && (
          <IdeasHomeView
            starterGames={starterGames}
            unlockedCount={unlockedIds.length}
            totalCount={CUBE_CATALOG.length}
            onQuickPlay={(g) => {
              sound.playSnap();
              setQuickPlayGame(g);
            }}
            onOpenWorkshop={handleOpenInWorkshop}
            onGoCollection={() => setTab('collection')}
          />
        )}

        {tab === 'workshop' && (
          <CubeWorkshop
            activeGame={activeGame}
            baselineRootCube={baselineRootCube}
            sessionKey={workshopSessionKey}
            unlockedIds={unlockedIds}
            onChangeGame={setActiveGame}
            onSaveToShowcase={handleSaveToShowcase}
            onMilestone={handleMilestone}
            onDiscoveryEvent={handleDiscoveryEvent}
          />
        )}

        {tab === 'collection' && (
          <CollectionView
            unlockedIds={unlockedIds}
            onUseCubeInWorkshop={handleUseCubeFromCollection}
          />
        )}

        {tab === 'showcase' && (
          <ShowcaseParkView
            savedGames={savedGames}
            showcaseGames={showcaseGames}
            reactions={reactions}
            onReact={(id) =>
              setReactions((prev) => ({ ...prev, [id]: (prev[id] ?? 10) + 1 }))
            }
            onDisassemble={handleOpenInWorkshop}
            onDeleteSavedGame={handleDeleteSavedGame}
            onMilestone={handleMilestone}
          />
        )}
      </main>

      {/* Quick Play Modal from Starter Hub */}
      {quickPlayGame && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F6F7FB] rounded-2xl border border-slate-200 max-w-4xl w-full p-5 shadow-2xl flex flex-col gap-4 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{quickPlayGame.title}</h3>
                <p className="text-xs text-slate-500">{quickPlayGame.subtitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = quickPlayGame;
                    setQuickPlayGame(null);
                    handleOpenInWorkshop(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Разобрать на кубики
                </button>
                <button
                  type="button"
                  onClick={() => setQuickPlayGame(null)}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Закрыть игру"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <GameRuntimeCanvas
              rootCube={quickPlayGame.rootCube}
              onMilestone={handleMilestone}
              onBackToBuild={() => {
                const target = quickPlayGame;
                setQuickPlayGame(null);
                handleOpenInWorkshop(target);
              }}
            />
          </div>
        </div>
      )}

      {/* Collectible Cube Discovery Toast */}
      {toastCube && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-white rounded-2xl border border-amber-300 shadow-xl p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 cube-bevel flex items-center justify-center shrink-0">
            <CubeVisualIcon visual={toastCube.visual} size={34} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-amber-700">Новый кубик открыт!</div>
            <div className="text-sm font-bold text-slate-900 truncate">{toastCube.name}</div>
            <div className="text-xs text-slate-500 truncate">{toastCube.shortDesc}</div>
          </div>
          <button
            type="button"
            onClick={() => setToastCubeId(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Закрыть уведомление"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

interface IdeasHomeViewProps {
  starterGames: GamePackage[];
  unlockedCount: number;
  totalCount: number;
  onQuickPlay: (game: GamePackage) => void;
  onOpenWorkshop: (game: GamePackage) => void;
  onGoCollection: () => void;
}

const IdeasHomeView: React.FC<IdeasHomeViewProps> = ({
  starterGames,
  unlockedCount,
  totalCount,
  onQuickPlay,
  onOpenWorkshop,
  onGoCollection,
}) => {
  const [selectedDepth, setSelectedDepth] = useState<number>(2);

  const depthExamples = [
    {
      level: 'Уровень 0 · Мир',
      title: 'Кубик «Парк развлечений»',
      desc: 'Большой контейнер, внутри которого стоят игровые автоматы с разными играми.',
      visual: 'meadow',
    },
    {
      level: 'Уровень 1 · Игра и Сцена',
      title: 'Кубик «Космический рыцарь»',
      desc: 'Содержит механику Платформера, сцену Космоса, монстров, пружины и финиш.',
      visual: 'space',
    },
    {
      level: 'Уровень 2 · Персонаж',
      title: 'Кубик «Рыцарь»',
      desc: 'Внутри героя лежат его тело, здоровье, прыжок, реактивный ранец и меч.',
      visual: 'knight',
    },
    {
      level: 'Уровень 3 · Функция и Грани',
      title: 'Кубик «Атака» и Лазерный меч',
      desc: 'Даже удар мечом состоит из кубиков: найти врага, проверить дистанцию и нанести урон!',
      visual: 'laser_sword',
    },
  ];

  const roleCards: Array<{ role: CubeRole; examples: string; visual: string }> = [
    { role: 'character', examples: 'Котёнок, Рыцарь, Ракета, Слайм', visual: 'cat' },
    { role: 'object', examples: 'Монетка, Дверь, Пружина, Портал', visual: 'chest' },
    { role: 'scene', examples: 'Луг, Волшебный лес, Космос', visual: 'forest' },
    { role: 'function', examples: 'Двойной прыжок, Ранец, Магнит', visual: 'double_jump' },
    { role: 'mechanic', examples: 'Платформер, Лабиринт, Раннер', visual: 'platformer' },
  ];

  return (
    <div className="flex flex-col gap-10">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="text-xs font-semibold text-blue-600 mb-2">
              Игровой конструктор нового поколения для детей
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight text-balance">
              Всё в игре — это кубики. Даже сама игра.
            </h1>
            <p className="text-base text-slate-600 mt-3 leading-relaxed max-w-xl">
              Не нужно начинать с пустого поля или писать код. Выбери готовую идею, играй сразу или нажми «Разобрать игру», чтобы заглянуть внутрь любого героя, двери или механики и переделать всё по-своему.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenWorkshop(starterGames[0])}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Открыть «Прыгающего кота»
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoCollection}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-600" />
              Коллекция: {unlockedCount}/{totalCount}
            </button>
          </div>
        </div>

        {/* Interactive Nesting Depth Explorer */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Как работает вложенность кубиков</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Нажми на любой слой, чтобы увидеть, что спрятано внутри
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            {depthExamples.map((d, idx) => {
              const active = selectedDepth === idx;
              return (
                <React.Fragment key={d.level}>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playSnap();
                      setSelectedDepth(idx);
                    }}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-indigo-50 border-indigo-400'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <CubeVisualIcon visual={d.visual} size={24} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-indigo-700">{d.level}</div>
                      <div className="text-xs font-bold text-slate-900 truncate">{d.title}</div>
                    </div>
                  </button>
                  {idx < depthExamples.length - 1 && (
                    <div className="flex justify-center">
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">
            {depthExamples[selectedDepth].desc}
          </p>
        </div>
      </section>

      {/* 4 Ready-to-Play Starter Game Ideas */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Выбери готовую игровую идею</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Сначала поиграй, а потом разбери игру на кубики и придумай свой сюжет.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {starterGames.map((game) => (
            <article
              key={game.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
            >
              <div className="aspect-video w-full bg-slate-100 overflow-hidden relative">
                {game.coverImage ? (
                  <img
                    src={game.coverImage}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100">
                    <CubeVisualIcon visual={game.rootCube.visual} size={64} />
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-col gap-3 flex-1">
                <div>
                  <div className="text-xs text-slate-500">{game.subtitle}</div>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{game.title}</h3>
                  <p className="text-sm text-slate-600 mt-1">{game.rootCube.description}</p>
                </div>

                <div className="flex items-center gap-2.5 pt-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => onQuickPlay(game)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Играть сразу
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenWorkshop(game)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Разобрать и изменить
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5 Fundamental Cube Roles + Discovery Cycles */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Пять видов кубиков</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Любой кубик можно вложить в другой или соединить магнитными гранями.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {roleCards.map((rc) => {
              const meta = ROLE_META[rc.role];
              return (
                <div
                  key={rc.role}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col gap-2"
                >
                  <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 cube-bevel flex items-center justify-center">
                    <CubeVisualIcon visual={rc.visual} size={28} />
                  </div>
                  <div className={`text-xs font-bold ${meta.text}`}>{meta.label}</div>
                  <div className="text-[11px] text-slate-600 leading-snug">{rc.examples}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-amber-600" />
            <h2 className="text-lg font-bold text-slate-900">Задания открытий</h2>
          </div>
          <ul className="flex flex-col gap-2 text-xs text-slate-700">
            <li className="pb-2 border-b border-slate-100">
              Пройди любую игру до флага, чтобы открыть <strong>Ракету</strong>, <strong>Пружину</strong> и <strong>Раннер</strong>.
            </li>
            <li className="pb-2 border-b border-slate-100">
              Загляни внутрь кубика <strong>Секретная дверь</strong>, чтобы найти 3 скрытых режима и открыть <strong>Портал</strong>.
            </li>
            <li>
              Поставь 10 кубиков на поле или победи монстра мечом, чтобы открыть <strong>Летающую платформу</strong> и <strong>Мини-Дракона</strong>.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
