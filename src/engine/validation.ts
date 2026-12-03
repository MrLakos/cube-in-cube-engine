import { CubeInstance, CubeRole, MechanicMode } from './types';
import { resolveDoorMode } from './components';
import { validateLogicChain } from './logicRegistry';

export type ValidationSeverity = 'error' | 'warning' | 'hint';

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  levelIndex: number;
  levelName: string;
  title: string;
  hint: string;
  fixRole?: CubeRole;
  fixTemplateId?: string;
  fixButtonLabel?: string;
  canAutoPlace?: boolean;
}

export interface ValidationReport {
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  hints: ValidationIssue[];
  canLaunch: boolean;
}

/**
 * Mode-aware game integrity validator.
 * Checks every Scene level in rootCube for:
 * - Controllable hero presence (Error)
 * - Win condition presence (Error in platformer/maze/space; Warning in runner)
 * - Door unlock playability (Key / 3 stars) (Warning)
 * - Paired portals (Warning)
 * - Valid logic chains on placed cubes (Warning)
 * - Optional polish suggestions like collectible stars/coins (Hint)
 */
export function validateGame(rootCube: CubeInstance): ValidationReport {
  const issues: ValidationIssue[] = [];
  const scenes = rootCube.children.filter((c) => c.role === 'scene');
  const checkScenes = scenes.length > 0 ? scenes : [rootCube];
  const mechCube = rootCube.children.find((c) => c.role === 'mechanic') ?? rootCube;
  const mechanicMode: MechanicMode =
    mechCube.props.mechanicMode ?? rootCube.props.mechanicMode ?? 'platformer';

  checkScenes.forEach((sc, idx) => {
    const levelLabel = `Уровень ${idx + 1}`;
    const items = sc.children.filter(
      (c) => typeof c.gridX === 'number' && typeof c.gridY === 'number'
    );

    // 1. Controllable Hero Check (Always Error)
    const hasHero = items.some(
      (c) => c.props.isHero || (c.role === 'character' && !c.props.isEnemy)
    );
    if (!hasHero) {
      issues.push({
        id: `no-hero-${idx}`,
        severity: 'error',
        levelIndex: idx,
        levelName: levelLabel,
        title: `На «${levelLabel}» нет персонажа, которым можно управлять`,
        hint: 'Добавь героя (например, Котёнка, Рыцаря или Робота) из вкладки «Герои» слева — иначе в игру нельзя будет играть.',
        fixRole: 'character',
        fixTemplateId: 'char.cat',
        fixButtonLabel: 'Выбрать Котёнка в палитре',
        canAutoPlace: true,
      });
    }

    // 2. Win Condition Check (Mode-aware: Warning in runner, Error in other modes)
    const hasWinCondition = items.some(
      (c) =>
        c.templateId === 'obj.finish' ||
        c.logicChains.some((lc) => lc.actions.some((a) => a.code === 'win_level'))
    );
    if (!hasWinCondition) {
      const isRunner = mechanicMode === 'runner';
      issues.push({
        id: `no-win-${idx}`,
        severity: isRunner ? 'warning' : 'error',
        levelIndex: idx,
        levelName: levelLabel,
        title: `На «${levelLabel}» не найден способ завершить уровень`,
        hint: isRunner
          ? 'В режиме «Авто-раннер» можно бежать и без флага, но если хочешь победу в конце — поставь кубик «Финиш» из вкладки «Объекты».'
          : 'Добавь флажок «Финиш» из вкладки «Объекты» или примагнити действие «Победа в уровне!» к любому кубику.',
        fixRole: 'object',
        fixTemplateId: 'obj.finish',
        fixButtonLabel: 'Выбрать «Финиш» в палитре',
        canAutoPlace: true,
      });
    }

    // 3. Door Playability Checks (Warning)
    const doors = items.filter((c) => c.templateId === 'obj.door');
    const needsKeyDoor = doors.some((d) => resolveDoorMode(d) === 'key');
    const hasKey = items.some(
      (c) =>
        c.templateId === 'obj.key' ||
        c.logicChains.some((lc) => lc.actions.some((a) => a.code === 'collect_key'))
    );
    if (needsKeyDoor && !hasKey) {
      issues.push({
        id: `door-no-key-${idx}`,
        severity: 'warning',
        levelIndex: idx,
        levelName: levelLabel,
        title: `На «${levelLabel}» есть запертая Дверь, но нет Золотого ключа`,
        hint: 'Поставь «Золотой ключ» из вкладки «Объекты» или открой Дверь изнутри и переключи её на открытие при касании.',
        fixRole: 'object',
        fixTemplateId: 'obj.key',
        fixButtonLabel: 'Выбрать «Золотой ключ»',
        canAutoPlace: true,
      });
    }

    const needsStarsDoor = doors.some((d) => resolveDoorMode(d) === 'stars');
    const starCount = items.filter((c) => c.templateId === 'obj.star').length;
    if (needsStarsDoor && starCount < 3) {
      issues.push({
        id: `door-no-stars-${idx}`,
        severity: 'warning',
        levelIndex: idx,
        levelName: levelLabel,
        title: `На «${levelLabel}» Дверь требует 3 звезды (сейчас ${starCount})`,
        hint: 'Добавь ещё звёзд из вкладки «Объекты», чтобы игрок смог открыть эту дверь.',
        fixRole: 'object',
        fixTemplateId: 'obj.star',
        fixButtonLabel: 'Выбрать «Звезда» в палитре',
        canAutoPlace: false,
      });
    }

    // 4. Single Portal Warning
    const portalCount = items.filter((c) => c.templateId === 'obj.portal').length;
    if (portalCount === 1) {
      issues.push({
        id: `single-portal-${idx}`,
        severity: 'warning',
        levelIndex: idx,
        levelName: levelLabel,
        title: `На «${levelLabel}» стоит только 1 Портал`,
        hint: 'Телепорту нужна пара! Поставь второй «Портал» из вкладки «Объекты», чтобы герой мог переноситься между ними.',
        fixRole: 'object',
        fixTemplateId: 'obj.portal',
        fixButtonLabel: 'Выбрать «Портал» в палитре',
        canAutoPlace: false,
      });
    }

    // 5. Broken Logic Chain Validation (Warning)
    for (const item of items) {
      for (const chain of item.logicChains) {
        const res = validateLogicChain(chain);
        if (!res.valid) {
          issues.push({
            id: `bad-logic-${idx}-${item.uid}-${chain.uid}`,
            severity: 'warning',
            levelIndex: idx,
            levelName: levelLabel,
            title: `На «${levelLabel}» у кубика «${item.name}» неполная логическая связка`,
            hint: `${res.reason ?? 'Проверь магнитные грани кубика'}. Открой этот кубик в инспекторе и поправь связку.`,
          });
        }
      }
    }

    // 6. Optional Polish Hint (no collectibles at all)
    const hasCollectibles = items.some(
      (c) =>
        c.templateId === 'obj.coin' ||
        c.templateId === 'obj.star' ||
        c.templateId === 'obj.chest'
    );
    if (!hasCollectibles && items.length > 0) {
      issues.push({
        id: `hint-collectibles-${idx}`,
        severity: 'hint',
        levelIndex: idx,
        levelName: levelLabel,
        title: `Подсказка для «${levelLabel}»: добавь монетки или звёзды`,
        hint: 'Игрокам нравится собирать сокровища по пути к финишу — возьми «Монетку» или «Звезду» во вкладке «Объекты».',
        fixRole: 'object',
        fixTemplateId: 'obj.star',
        fixButtonLabel: 'Выбрать «Звезду»',
        canAutoPlace: false,
      });
    }
  });

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const hints = issues.filter((i) => i.severity === 'hint');

  return {
    issues,
    errors,
    warnings,
    hints,
    canLaunch: errors.length === 0,
  };
}
