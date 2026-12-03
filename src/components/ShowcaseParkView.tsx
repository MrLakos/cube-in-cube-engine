import React, { useState } from 'react';
import { Play, Layers, Heart, Sparkles, X, Gamepad2 } from 'lucide-react';
import { GamePackage, countNestedCubes } from '../engine/types';
import { GameRuntimeCanvas, GameplayMilestone } from '../engine/GameRuntimeCanvas';
import { CubeVisualIcon } from './CubeVisualIcon';
import { sound } from '../engine/sound';

interface ShowcaseParkViewProps {
  savedGames: GamePackage[];
  showcaseGames: GamePackage[];
  reactions: Record<string, number>;
  onReact: (gameId: string) => void;
  onDisassemble: (game: GamePackage) => void;
  onMilestone: (milestone: GameplayMilestone) => void;
}

export const ShowcaseParkView: React.FC<ShowcaseParkViewProps> = ({
  savedGames,
  showcaseGames,
  reactions,
  onReact,
  onDisassemble,
  onMilestone,
}) => {
  const [playingGame, setPlayingGame] = useState<GamePackage | null>(null);

  const allMachines = [...savedGames, ...showcaseGames];

  return (
    <div className="flex flex-col gap-8">
      {/* Meta-Cube Park Header */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-indigo-600 mb-1">
            Мета-кубик мира · Уровень вложения 0
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Парк развлечений «Витрина игр»</h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Даже целая игра — это кубик! Каждый игровой автомат в парке хранит внутри себя сцену, персонажей и правила. Запускай игры или нажимай «Разобрать игру», чтобы увидеть, как они устроены.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
          <Gamepad2 className="w-7 h-7 text-indigo-600" />
          <div>
            <div className="text-lg font-bold text-slate-900 font-mono-nums">
              {allMachines.length}
            </div>
            <div className="text-xs text-slate-500">Автоматов в парке</div>
          </div>
        </div>
      </div>

      {/* Saved Games Section */}
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold text-slate-900">Мои сохранённые игры</h2>
          <span className="text-xs text-slate-500 font-mono-nums">{savedGames.length} шт.</span>
        </div>

        {savedGames.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
            <p className="text-sm text-slate-600">
              Ты ещё не сохранил ни одной своей игры. Открой «Мастерскую», поменяй кубики и нажми «Сохранить в Витрину»!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedGames.map((game) => (
              <ArcadeMachineCard
                key={game.id}
                game={game}
                likes={reactions[game.id] ?? 0}
                onPlay={() => {
                  sound.playSnap();
                  setPlayingGame(game);
                }}
                onDisassemble={() => onDisassemble(game)}
                onReact={() => onReact(game.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Community Showcase Section */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Игры других создателей</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Здесь нет гонки за подписчиками — мы отмечаем игры за самые смелые идеи и механики.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {showcaseGames.map((game) => (
            <ArcadeMachineCard
              key={game.id}
              game={game}
              likes={reactions[game.id] ?? 12}
              onPlay={() => {
                sound.playSnap();
                setPlayingGame(game);
              }}
              onDisassemble={() => onDisassemble(game)}
              onReact={() => onReact(game.id)}
            />
          ))}
        </div>
      </section>

      {/* Playable Arcade Modal */}
      {playingGame && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F6F7FB] rounded-2xl border border-slate-200 max-w-4xl w-full p-5 shadow-2xl flex flex-col gap-4 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{playingGame.title}</h3>
                <p className="text-xs text-slate-500">
                  {playingGame.author ?? 'Моя игра'} · {playingGame.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = playingGame;
                    setPlayingGame(null);
                    onDisassemble(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Разобрать игру
                </button>
                <button
                  type="button"
                  onClick={() => setPlayingGame(null)}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Закрыть игровой автомат"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <GameRuntimeCanvas
              rootCube={playingGame.rootCube}
              onMilestone={onMilestone}
              onBackToBuild={() => {
                const target = playingGame;
                setPlayingGame(null);
                onDisassemble(target);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface ArcadeMachineCardProps {
  game: GamePackage;
  likes: number;
  onPlay: () => void;
  onDisassemble: () => void;
  onReact: () => void;
}

const ArcadeMachineCard: React.FC<ArcadeMachineCardProps> = ({
  game,
  likes,
  onPlay,
  onDisassemble,
  onReact,
}) => {
  const nestedCount = countNestedCubes(game.rootCube);
  const scene = game.rootCube.children.find((c) => c.role === 'scene');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 cube-bevel flex items-center justify-center shrink-0">
            <CubeVisualIcon visual={scene?.visual ?? game.rootCube.visual} size={34} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate">{game.title}</h3>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              {game.author ?? 'Автор: Ты'} · {nestedCount} кубиков внутри
            </div>
          </div>
        </div>
      </div>

      {game.awardBadge && (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{game.awardBadge}</span>
        </div>
      )}

      <p className="text-xs text-slate-600 leading-relaxed flex-1">
        {game.rootCube.description ?? game.subtitle}
      </p>

      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={onPlay}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          Играть
        </button>
        <button
          type="button"
          onClick={onDisassemble}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5" />
          Разобрать
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playCoin();
            onReact();
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer font-mono-nums"
          aria-label="Нравится игра"
        >
          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
          {likes}
        </button>
      </div>
    </div>
  );
};
