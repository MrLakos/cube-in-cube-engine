import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMazeKeyGame,
  createRobotRunnerGame,
  createShowcaseGames,
  createSpaceKnightGame,
  createStarterCatGame,
  instantiateCube,
} from '../catalog';
import {
  CubeInstance,
  cloneCube,
  wouldCreateCycle,
} from '../types';
import {
  resolveCubeCapabilities,
  resolveDoorMode,
  upsertCubeComponent,
} from '../components';
import {
  evaluateCondition,
  executeLogicAction,
  registerAction,
  validateLogicChain,
} from '../logicRegistry';
import { validateGame } from '../validation';

test('All starter and showcase games pass validation with zero errors', () => {
  const games = [
    createStarterCatGame(),
    createSpaceKnightGame(),
    createMazeKeyGame(),
    createRobotRunnerGame(),
    ...createShowcaseGames(),
  ];

  for (const game of games) {
    const report = validateGame(game.rootCube);
    assert.equal(
      report.errors.length,
      0,
      `Expected zero errors for "${game.title}", got: ${report.errors.map((e) => e.title).join('; ')}`
    );
    assert.equal(report.canLaunch, true);
  }
});

test('Validation blocks launch when controllable hero is missing', () => {
  const game = createStarterCatGame();
  const scene = game.rootCube.children.find((c) => c.role === 'scene')!;
  scene.children = scene.children.filter((c) => !c.props.isHero);

  const report = validateGame(game.rootCube);
  assert.equal(report.canLaunch, false);
  assert.ok(report.errors.some((e) => e.id === 'no-hero-0'));
});

test('Validation treats missing finish as Error in platformer but Warning in runner', () => {
  // Platformer without finish -> Error (blocks launch)
  const plat = createStarterCatGame();
  const platScene = plat.rootCube.children.find((c) => c.role === 'scene')!;
  platScene.children = platScene.children.filter((c) => c.templateId !== 'obj.finish');
  const platReport = validateGame(plat.rootCube);
  assert.equal(platReport.canLaunch, false);
  assert.ok(platReport.errors.some((e) => e.id === 'no-win-0'));

  // Runner without finish -> Warning (can still launch!)
  const runner = createRobotRunnerGame();
  const runnerScene = runner.rootCube.children.find((c) => c.role === 'scene')!;
  runnerScene.children = runnerScene.children.filter((c) => c.templateId !== 'obj.finish');
  const runnerReport = validateGame(runner.rootCube);
  assert.equal(runnerReport.canLaunch, true);
  assert.ok(runnerReport.warnings.some((w) => w.id === 'no-win-0'));
});

test('Validation detects locked door without key, single portal, and invalid logic chain', () => {
  const maze = createMazeKeyGame();
  const scene = maze.rootCube.children.find((c) => c.role === 'scene')!;
  // Remove key
  scene.children = scene.children.filter((c) => c.templateId !== 'obj.key');
  // Add a single portal
  scene.children.push(instantiateCube('obj.portal', { gridX: 2, gridY: 2 }));
  // Add a cube with an invalid logic action
  const badCube = instantiateCube('obj.coin', { gridX: 3, gridY: 3 });
  badCube.logicChains = [
    {
      uid: 'bad_lc',
      event: { uid: 'e1', kind: 'event', code: 'on_touch', label: 'Когда коснулся' },
      condition: { uid: 'c1', kind: 'condition', code: 'always', label: 'Всегда' },
      actions: [{ uid: 'a1', kind: 'action', code: 'non_existent_action', label: '???' }],
    },
  ];
  scene.children.push(badCube);

  const report = validateGame(maze.rootCube);
  assert.ok(report.warnings.some((w) => w.id === 'door-no-key-0'));
  assert.ok(report.warnings.some((w) => w.id === 'single-portal-0'));
  assert.ok(report.warnings.some((w) => w.id.startsWith('bad-logic-0-')));
});

test('Component system works for custom cubes independent of templateId', () => {
  const customFlyingCat: CubeInstance = {
    uid: 'custom_1',
    templateId: 'custom.flying_cat',
    name: 'Летающий кот',
    role: 'character',
    visual: 'cat',
    props: { isHero: true },
    components: [
      { type: 'movement', speed: 290, trailColor: '#38BDF8' },
      { type: 'jump', force: 550, extraAirJumps: 2 },
      { type: 'health', maxHp: 5 },
    ],
    children: [
      {
        uid: 'custom_wing',
        templateId: 'custom.wings_pack',
        name: 'Крылья',
        role: 'function',
        visual: 'jetpack',
        props: {},
        components: [
          { type: 'jetpack', thrust: 2100 },
          { type: 'magnet', radius: 220 },
        ],
        children: [],
        logicChains: [],
      },
    ],
    logicChains: [],
  };

  const caps = resolveCubeCapabilities(customFlyingCat);
  assert.equal(caps.speed, 290);
  assert.equal(caps.jumpForce, 550);
  assert.equal(caps.hasDoubleJump, true);
  assert.equal(caps.maxAirJumps, 3);
  assert.equal(caps.maxHp, 5);
  assert.equal(caps.hasJetpack, true);
  assert.equal(caps.jetpackThrust, 2100);
  assert.equal(caps.hasMagnet, true);
  assert.equal(caps.magnetRadius, 220);
  assert.equal(caps.trailColor, '#38BDF8');
});

test('Backward compatibility: legacy saved cube JSON without components still resolves and clones', () => {
  const legacySavedJson = JSON.stringify({
    uid: 'legacy_hero',
    templateId: 'char.cat',
    name: 'Старый кот',
    role: 'character',
    visual: 'cat',
    props: { isHero: true, speed: 240, jumpForce: 510, hp: 3 },
    children: [
      {
        uid: 'legacy_dj',
        templateId: 'func.double_jump',
        name: 'Двойной прыжок',
        role: 'function',
        visual: 'double_jump',
        props: { hasDoubleJump: true },
        children: [],
        logicChains: [],
      },
    ],
    logicChains: [],
  });

  const parsed: CubeInstance = JSON.parse(legacySavedJson);
  const cloned = cloneCube(parsed, false);
  assert.notEqual(cloned.uid, parsed.uid);
  const caps = resolveCubeCapabilities(cloned);
  assert.equal(caps.hasDoubleJump, true);
  assert.equal(caps.speed, 240);

  // Legacy door without components resolves mode from props
  const legacyDoor: CubeInstance = {
    uid: 'legacy_door',
    templateId: 'obj.door',
    name: 'Дверь',
    role: 'object',
    visual: 'door',
    props: { isSolid: true, doorMode: 'stars' },
    children: [],
    logicChains: [],
  };
  assert.equal(resolveDoorMode(legacyDoor), 'stars');
});

test('Cycle detection catches both direct and transitive nesting cycles', () => {
  const root: CubeInstance = {
    uid: 'a',
    templateId: 'tpl.A',
    name: 'A',
    role: 'mechanic',
    visual: 'platformer',
    props: {},
    children: [
      {
        uid: 'b',
        templateId: 'tpl.B',
        name: 'B',
        role: 'scene',
        visual: 'meadow',
        props: {},
        children: [],
        logicChains: [],
      },
    ],
    logicChains: [],
  };

  // Direct cycle: putting B inside B, or A inside B
  assert.equal(wouldCreateCycle(root, 'b', 'tpl.B'), true);
  assert.equal(wouldCreateCycle(root, 'b', 'tpl.A'), true);
  assert.equal(wouldCreateCycle(root, 'b', 'tpl.C'), false);

  // Transitive cycle: inserting C that already contains A inside B
  const subtreeCContainingA: CubeInstance = {
    uid: 'c',
    templateId: 'tpl.C',
    name: 'C',
    role: 'object',
    visual: 'chest',
    props: {},
    children: [
      {
        uid: 'nested_a',
        templateId: 'tpl.A',
        name: 'A',
        role: 'mechanic',
        visual: 'platformer',
        props: {},
        children: [],
        logicChains: [],
      },
    ],
    logicChains: [],
  };
  assert.equal(wouldCreateCycle(root, 'b', 'tpl.C', subtreeCContainingA), true);
});

test('Logic Registry evaluates conditions and supports registering new custom actions', () => {
  assert.equal(evaluateCondition('has_key', { keys: 1, stars: 0, nearEnemy: false }), true);
  assert.equal(evaluateCondition('has_key', { keys: 0, stars: 0, nearEnemy: false }), false);
  assert.equal(evaluateCondition('stars_3', { keys: 0, stars: 3, nearEnemy: false }), true);

  registerAction({
    code: 'test_bonus_50',
    label: 'Бонус +50',
    execute: (ctx) => ctx.addScore(50, '+50 BONUS'),
  });

  let added = 0;
  const ok = executeLogicAction('test_bonus_50', {
    scoreValue: 10,
    entityTemplateId: 'obj.coin',
    addScore: (amt) => {
      added += amt;
    },
    collectStar: () => {},
    collectKey: () => {},
    playSound: () => {},
    destroySelf: () => {},
    spawnCoin: () => {},
    bouncePlayer: () => {},
    hurtPlayer: () => {},
    winLevel: () => {},
  });
  assert.equal(ok, true);
  assert.equal(added, 50);

  const chainCheck = validateLogicChain({
    uid: 'lc1',
    event: { uid: 'e', kind: 'event', code: 'on_touch', label: 'Когда коснулся' },
    condition: { uid: 'c', kind: 'condition', code: 'always', label: 'Всегда' },
    actions: [{ uid: 'a', kind: 'action', code: 'test_bonus_50', label: 'Бонус +50' }],
  });
  assert.equal(chainCheck.valid, true);
});

test('upsertCubeComponent allows lowering hero stats and updating nested door mode', () => {
  const cat = instantiateCube('char.cat');
  cat.props.speed = 160;
  cat.components = upsertCubeComponent(cat.components, { type: 'movement', speed: 160 });
  cat.props.hp = 2;
  cat.components = upsertCubeComponent(cat.components, { type: 'health', maxHp: 2 });
  cat.children = cat.children.map((ch) =>
    ch.templateId === 'func.health'
      ? { ...ch, props: { ...ch.props, hp: 2 }, components: upsertCubeComponent(ch.components, { type: 'health', maxHp: 2 }) }
      : ch
  );
  const caps = resolveCubeCapabilities(cat);
  assert.equal(caps.speed, 160);
  assert.equal(caps.maxHp, 2);

  const door = instantiateCube('obj.door');
  assert.equal(resolveDoorMode(door), 'key');
  // Editing inner func.door_behavior changes effective door mode
  const innerRule = door.children.find((c) => c.templateId === 'func.door_behavior')!;
  innerRule.props.doorMode = 'touch';
  innerRule.components = upsertCubeComponent(innerRule.components, { type: 'door_lock', mode: 'touch' });
  assert.equal(resolveDoorMode(door), 'touch');
});

