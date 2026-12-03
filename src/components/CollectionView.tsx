import React, { useState } from 'react';
import { Lock, Layers, ArrowRight, CheckCircle2 } from 'lucide-react';
import { CUBE_CATALOG, getTemplate } from '../engine/catalog';
import { CubeRarity, CubeRole, RARITY_LABEL, ROLE_META } from '../engine/types';
import { CubeVisualIcon } from './CubeVisualIcon';
import { sound } from '../engine/sound';

interface CollectionViewProps {
  unlockedIds: string[];
  onUseCubeInWorkshop: (templateId: string) => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  unlockedIds,
  onUseCubeInWorkshop,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | CubeRole>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | CubeRarity>('all');
  const [selectedId, setSelectedId] = useState<string>('char.knight');

  const visibleCubes = CUBE_CATALOG.filter((c) => {
    if (roleFilter !== 'all' && c.role !== roleFilter) return false;
    if (rarityFilter !== 'all' && c.rarity !== rarityFilter) return false;
    return true;
  });

  const selected = getTemplate(selectedId);
  const selectedUnlocked = unlockedIds.includes(selected.id);
  const selectedMeta = ROLE_META[selected.role];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Коллекция кубиков</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Здесь живут твои игровые возможности. Открывай новые кубики через эксперименты, победы и исследование вложенности — без покупок и доната.
          </p>
        </div>
        <div className="text-sm font-semibold text-slate-700 font-mono-nums">
          Открыто {unlockedIds.length} из {CUBE_CATALOG.length} кубиков
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              { id: 'all', label: 'Все типы' },
              { id: 'character', label: 'Персонажи' },
              { id: 'object', label: 'Объекты' },
              { id: 'scene', label: 'Сцены' },
              { id: 'function', label: 'Функции' },
              { id: 'mechanic', label: 'Механики' },
            ] as Array<{ id: 'all' | CubeRole; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRoleFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                roleFilter === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              { id: 'all', label: 'Любая редкость' },
              { id: 'starter', label: 'Базовые' },
              { id: 'unlockable', label: 'Открываемые' },
              { id: 'creative', label: 'Творческие' },
            ] as Array<{ id: 'all' | CubeRarity; label: string }>
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRarityFilter(r.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                rarityFilter === r.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid + Anatomy Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {visibleCubes.map((tpl) => {
            const isUnlocked = unlockedIds.includes(tpl.id);
            const isSelected = selectedId === tpl.id;
            const meta = ROLE_META[tpl.role];
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  sound.playSnap();
                  setSelectedId(tpl.id);
                }}
                className={`flex flex-col items-start gap-2.5 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm'
                    : isUnlocked
                      ? 'bg-white border-slate-200 hover:border-slate-300'
                      : 'bg-slate-100/80 border-slate-200 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 cube-bevel flex items-center justify-center relative">
                  <CubeVisualIcon visual={tpl.visual} size={34} />
                  {!isUnlocked && (
                    <div className="absolute inset-0 rounded-xl bg-slate-900/45 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-white" />
                    </div>
                  )}
                </div>
                <div className="w-full min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{tpl.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    <span className={meta.text}>{meta.label}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{RARITY_LABEL[tpl.rarity]}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Cube Anatomy Card */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 sticky top-6 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 cube-bevel flex items-center justify-center shrink-0">
              <CubeVisualIcon visual={selected.visual} size={44} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-900">{selected.name}</h2>
              <div className="text-xs text-slate-500 mt-1">
                <span className={selectedMeta.text}>{selectedMeta.label}</span>
                <span aria-hidden="true"> · </span>
                <span>{RARITY_LABEL[selected.rarity]}</span>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{selected.shortDesc}</p>

          {/* Nested Children Preview */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-2">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Что внутри этого кубика</span>
            </div>
            {selected.defaultChildrenIds && selected.defaultChildrenIds.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {selected.defaultChildrenIds.map((cid) => {
                  const child = getTemplate(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedId(cid)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-left cursor-pointer"
                    >
                      <CubeVisualIcon visual={child.visual} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate">{child.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {ROLE_META[child.role].label}
                          {child.defaultChildrenIds?.length
                            ? ` · ${child.defaultChildrenIds.length} влож.`
                            : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Базовый атом кубика. Его можно вкладывать внутрь персонажей, объектов или сцен!
              </p>
            )}
          </div>

          {/* Unlock Status or Use CTA */}
          <div className="pt-3 border-t border-slate-100">
            {selectedUnlocked ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Кубик открыт и готов к сборке</span>
                </div>
                {(selected.placeableOnGrid || selected.role === 'scene' || selected.role === 'mechanic') && (
                  <button
                    type="button"
                    onClick={() => onUseCubeInWorkshop(selected.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Открыть в Мастерской
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                <div className="text-xs font-bold text-amber-900 mb-1">Как открыть этот кубик:</div>
                <div className="text-xs text-amber-800">{selected.unlockHint}</div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
