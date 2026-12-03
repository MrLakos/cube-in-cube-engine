import { LogicChain } from './types';

export interface LogicEventSpec {
  code: string;
  label: string;
}

export interface LogicConditionContext {
  keys: number;
  stars: number;
  nearEnemy: boolean;
}

export interface LogicConditionSpec {
  code: string;
  label: string;
  evaluate: (ctx: LogicConditionContext) => boolean;
}

export interface LogicActionContext {
  scoreValue: number;
  entityTemplateId: string;
  addScore: (amount: number, popupText?: string) => void;
  collectStar: () => void;
  collectKey: () => void;
  playSound: () => void;
  destroySelf: () => void;
  spawnCoin: () => void;
  bouncePlayer: (power: number) => void;
  hurtPlayer: () => void;
  winLevel: () => void;
}

export interface LogicActionSpec {
  code: string;
  label: string;
  execute: (ctx: LogicActionContext) => void;
}

const eventRegistry = new Map<string, LogicEventSpec>();
const conditionRegistry = new Map<string, LogicConditionSpec>();
const actionRegistry = new Map<string, LogicActionSpec>();

export function registerEvent(spec: LogicEventSpec): void {
  eventRegistry.set(spec.code, spec);
}

export function registerCondition(spec: LogicConditionSpec): void {
  conditionRegistry.set(spec.code, spec);
}

export function registerAction(spec: LogicActionSpec): void {
  actionRegistry.set(spec.code, spec);
}

export function getEventOptions(): Array<{ code: string; label: string }> {
  return Array.from(eventRegistry.values()).map(({ code, label }) => ({ code, label }));
}

export function getConditionOptions(): Array<{ code: string; label: string }> {
  return Array.from(conditionRegistry.values()).map(({ code, label }) => ({ code, label }));
}

export function getActionOptions(): Array<{ code: string; label: string }> {
  return Array.from(actionRegistry.values()).map(({ code, label }) => ({ code, label }));
}

export function hasRegisteredEvent(code: string): boolean {
  return eventRegistry.has(code);
}

export function hasRegisteredCondition(code: string): boolean {
  return conditionRegistry.has(code);
}

export function hasRegisteredAction(code: string): boolean {
  return actionRegistry.has(code);
}

export function evaluateCondition(code: string, ctx: LogicConditionContext): boolean {
  const spec = conditionRegistry.get(code);
  if (!spec) return false;
  return spec.evaluate(ctx);
}

export function executeLogicAction(code: string, ctx: LogicActionContext): boolean {
  const spec = actionRegistry.get(code);
  if (!spec) return false;
  spec.execute(ctx);
  return true;
}

export interface LogicChainCheckResult {
  valid: boolean;
  reason?: string;
}

export function validateLogicChain(chain: LogicChain): LogicChainCheckResult {
  if (!hasRegisteredEvent(chain.event.code)) {
    return {
      valid: false,
      reason: `Неизвестное событие «${chain.event.label || chain.event.code}»`,
    };
  }
  if (!hasRegisteredCondition(chain.condition.code)) {
    return {
      valid: false,
      reason: `Неизвестное условие «${chain.condition.label || chain.condition.code}»`,
    };
  }
  if (chain.actions.length === 0) {
    return {
      valid: false,
      reason: 'В логической связке нет ни одного действия',
    };
  }
  for (const act of chain.actions) {
    if (!hasRegisteredAction(act.code)) {
      return {
        valid: false,
        reason: `Неизвестное действие «${act.label || act.code}»`,
      };
    }
  }
  return { valid: true };
}

// === Built-in registrations ===

registerEvent({ code: 'on_touch', label: 'Когда коснулся' });
registerEvent({ code: 'on_jump', label: 'Когда прыгнул' });
registerEvent({ code: 'on_attack', label: 'Когда атаковал' });
registerEvent({ code: 'on_timer', label: 'Каждые 2 секунды' });
registerEvent({ code: 'on_start', label: 'При старте игры' });

registerCondition({
  code: 'always',
  label: 'Всегда',
  evaluate: () => true,
});
registerCondition({
  code: 'has_key',
  label: 'Если есть ключ',
  evaluate: (ctx) => ctx.keys > 0,
});
registerCondition({
  code: 'stars_3',
  label: 'Если собрано 3 звезды',
  evaluate: (ctx) => ctx.stars >= 3,
});
registerCondition({
  code: 'near_enemy',
  label: 'Если рядом враг',
  evaluate: (ctx) => ctx.nearEnemy,
});

registerAction({
  code: 'add_score',
  label: 'Дать +10 очков',
  execute: (ctx) => ctx.addScore(ctx.scoreValue),
});
registerAction({
  code: 'collect_star',
  label: 'Собрать звезду',
  execute: (ctx) => ctx.collectStar(),
});
registerAction({
  code: 'collect_key',
  label: 'Взять ключ',
  execute: (ctx) => ctx.collectKey(),
});
registerAction({
  code: 'play_sound',
  label: 'Проиграть звук',
  execute: (ctx) => ctx.playSound(),
});
registerAction({
  code: 'destroy_self',
  label: 'Исчезнуть',
  execute: (ctx) => ctx.destroySelf(),
});
registerAction({
  code: 'bounce_high',
  label: 'Подбросить вверх',
  execute: (ctx) => ctx.bouncePlayer(680),
});
registerAction({
  code: 'teleport',
  label: 'Телепортировать',
  execute: () => {
    // Handled by portal entity pair when touching a portal
  },
});
registerAction({
  code: 'open_door',
  label: 'Открыть дверь',
  execute: () => {
    // Handled on solid door collision check
  },
});
registerAction({
  code: 'hurt_player',
  label: 'Отнять 1 сердце',
  execute: (ctx) => ctx.hurtPlayer(),
});
registerAction({
  code: 'spawn_coin',
  label: 'Создать монетку',
  execute: (ctx) => ctx.spawnCoin(),
});
registerAction({
  code: 'laser_slash',
  label: 'Удар мечом',
  execute: () => {
    // Triggered via player attack input
  },
});
registerAction({
  code: 'win_level',
  label: 'Победа в уровне!',
  execute: (ctx) => ctx.winLevel(),
});
