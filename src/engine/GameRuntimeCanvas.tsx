import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Sword, Wrench, ArrowRightCircle } from 'lucide-react';
import { CubeInstance, MechanicMode, SkyTheme } from './types';
import { sound } from './sound';

export type GameplayMilestone =
  | 'win'
  | 'collect_5'
  | 'defeat_enemy'
  | 'use_portal'
  | 'use_spring'
  | 'open_door';

interface GameRuntimeCanvasProps {
  rootCube: CubeInstance;
  initialLevelIndex?: number;
  onMilestone?: (milestone: GameplayMilestone) => void;
  onBackToBuild?: () => void;
}

const LOGICAL_W = 800;
const LOGICAL_H = 480;
const TILE = 40;

interface RuntimeEntity {
  uid: string;
  templateId: string;
  visual: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  isSolid: boolean;
  isEnemy: boolean;
  hazard: boolean;
  moving: boolean;
  hp: number;
  alive: boolean;
  collected: boolean;
  doorMode: 'touch' | 'key' | 'stars';
  bouncePower: number;
  scoreValue: number;
  logicChains: CubeInstance['logicChains'];
  touchCooldown: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function collectCapabilities(cube: CubeInstance) {
  let hasDoubleJump = Boolean(cube.props.hasDoubleJump);
  let hasJetpack = Boolean(cube.props.hasJetpack);
  let hasLaserSword = Boolean(cube.props.hasLaserSword);
  let hasMagnet = Boolean(cube.props.hasMagnet);
  let speed = cube.props.speed ?? 230;
  let jumpForce = cube.props.jumpForce ?? 500;
  let maxHp = cube.props.hp ?? 3;
  let visual = cube.visual;
  let trailColor = cube.props.trailColor;

  for (const child of cube.children) {
    if (child.templateId === 'func.double_jump' || child.props.hasDoubleJump) hasDoubleJump = true;
    if (child.templateId === 'func.jetpack' || child.props.hasJetpack) hasJetpack = true;
    if (
      child.templateId === 'obj.laser_sword' ||
      child.templateId === 'obj.sword' ||
      child.templateId === 'func.attack' ||
      child.props.hasLaserSword
    ) {
      hasLaserSword = true;
    }
    if (child.templateId === 'func.magnet' || child.props.hasMagnet) hasMagnet = true;
    if (child.templateId === 'func.speed_boost') {
      speed = Math.max(speed, child.props.speed ?? 330);
      trailColor = child.props.trailColor ?? '#F59E0B';
    }
    if (child.templateId === 'func.jump' && child.props.jumpForce) {
      jumpForce = Math.max(jumpForce, child.props.jumpForce);
    }
    if (child.templateId === 'func.health' && child.props.hp) {
      maxHp = Math.max(maxHp, child.props.hp);
    }
    if (child.templateId.startsWith('part.body_')) {
      visual = child.visual;
    }
  }

  return {
    hasDoubleJump,
    hasJetpack,
    hasLaserSword,
    hasMagnet,
    speed,
    jumpForce,
    maxHp,
    visual,
    trailColor,
  };
}

function getEffectiveDoorMode(cube: CubeInstance): 'touch' | 'key' | 'stars' {
  const ruleChild = cube.children.find((c) => c.templateId === 'func.door_behavior');
  if (ruleChild?.props.doorMode) return ruleChild.props.doorMode;
  if (cube.props.doorMode) return cube.props.doorMode;
  const lc = cube.logicChains[0];
  if (lc?.condition.code === 'stars_3') return 'stars';
  if (lc?.condition.code === 'always') return 'touch';
  return 'key';
}

export const GameRuntimeCanvas: React.FC<GameRuntimeCanvasProps> = ({
  rootCube,
  initialLevelIndex = 0,
  onMilestone,
  onBackToBuild,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scenesList = rootCube.children.filter((c) => c.role === 'scene');
  const totalLevels = Math.max(1, scenesList.length);

  const [levelIndex, setLevelIndex] = useState(() =>
    Math.min(Math.max(0, initialLevelIndex), totalLevels - 1)
  );
  const carriedScoreRef = useRef(0);

  const [hud, setHud] = useState({
    score: 0,
    stars: 0,
    totalStars: 0,
    keys: 0,
    hp: 3,
    maxHp: 3,
    status: 'playing' as 'playing' | 'level_won' | 'won' | 'lost',
    mechanicLabel: 'Платформер',
    abilitiesLabel: '',
  });
  const [runSeed, setRunSeed] = useState(0);

  const keysPressed = useRef<Record<string, boolean>>({});
  const virtualInput = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    attack: false,
  });

  const milestoneRef = useRef(onMilestone);
  milestoneRef.current = onMilestone;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keysPressed.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };
    window.addEventListener('keydown', down, { passive: false });
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Extract active level Scene & Mechanic from rootCube
    const scenes = rootCube.children.filter((c) => c.role === 'scene');
    const safeIdx = Math.min(levelIndex, Math.max(0, scenes.length - 1));
    const sceneCube = scenes[safeIdx] ?? rootCube;
    const mechCube = rootCube.children.find((c) => c.role === 'mechanic') ?? rootCube;

    const mechanicMode: MechanicMode =
      mechCube.props.mechanicMode ?? rootCube.props.mechanicMode ?? 'platformer';
    const skyTheme: SkyTheme = sceneCube.props.skyTheme ?? 'meadow';
    const baseGravity =
      mechanicMode === 'maze'
        ? 0
        : mechCube.props.gravity ?? sceneCube.props.gravity ?? rootCube.props.gravity ?? 1;
    const autoRun = mechanicMode === 'runner' || Boolean(mechCube.props.autoRun);

    const gridItems = sceneCube.children.filter(
      (c) => typeof c.gridX === 'number' && typeof c.gridY === 'number'
    );

    const heroCube =
      gridItems.find((c) => c.props.isHero || c.role === 'character' && !c.props.isEnemy) ??
      null;

    const heroCaps = heroCube
      ? collectCapabilities(heroCube)
      : {
          hasDoubleJump: false,
          hasJetpack: mechanicMode === 'space',
          hasLaserSword: false,
          hasMagnet: false,
          speed: 230,
          jumpForce: 500,
          maxHp: 3,
          visual: 'cat',
          trailColor: undefined,
        };

    if (mechanicMode === 'space') {
      heroCaps.hasJetpack = true;
    }

    const player = {
      x: (heroCube?.gridX ?? 1) * TILE + 4,
      y: (heroCube?.gridY ?? 8) * TILE + 4,
      w: 32,
      h: 32,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      jumpsUsed: 0,
      hp: heroCaps.maxHp,
      maxHp: heroCaps.maxHp,
      invuln: 0,
      slashTimer: 0,
      slashCooldown: 0,
      portalCooldown: 0,
      jumpHeldLastFrame: false,
    };

    const entities: RuntimeEntity[] = gridItems
      .filter((c) => c !== heroCube)
      .map((c) => ({
        uid: c.uid,
        templateId: c.templateId,
        visual: c.visual,
        x: (c.gridX ?? 0) * TILE,
        y: (c.gridY ?? 0) * TILE,
        w: TILE,
        h: c.templateId === 'obj.spikes' ? 28 : TILE,
        vx: c.props.moving ? (c.props.speed ?? 85) : 0,
        vy: 0,
        startX: (c.gridX ?? 0) * TILE,
        startY: (c.gridY ?? 0) * TILE,
        isSolid: Boolean(c.props.isSolid),
        isEnemy: Boolean(c.props.isEnemy),
        hazard: Boolean(c.props.hazard),
        moving: Boolean(c.props.moving),
        hp: c.props.hp ?? 1,
        alive: true,
        collected: false,
        doorMode: getEffectiveDoorMode(c),
        bouncePower: c.props.bouncePower ?? 750,
        scoreValue: c.props.scoreValue ?? 10,
        logicChains: c.logicChains,
        touchCooldown: 0,
      }));

    // Adjust spikes vertical offset so they sit on bottom of tile
    for (const ent of entities) {
      if (ent.templateId === 'obj.spikes') {
        ent.y += 12;
      }
    }

    const totalStars = entities.filter((e) => e.templateId === 'obj.star').length;
    let score = carriedScoreRef.current;
    let stars = 0;
    let keys = 0;
    let itemsCollected = 0;
    let status: 'playing' | 'level_won' | 'won' | 'lost' = 'playing';

    const particles: Particle[] = [];
    const floatTexts: FloatingText[] = [];

    const abilityTags: string[] = [];
    if (heroCaps.hasDoubleJump) abilityTags.push('Двойной прыжок');
    if (heroCaps.hasJetpack) abilityTags.push('Ранец');
    if (heroCaps.hasLaserSword) abilityTags.push('Меч (E)');
    if (heroCaps.hasMagnet) abilityTags.push('Магнит');

    const mechNames: Record<MechanicMode, string> = {
      platformer: 'Платформер',
      maze: 'Лабиринт',
      runner: 'Авто-раннер',
      space: 'Космо-полёт',
    };

    const syncHud = () => {
      setHud({
        score,
        stars,
        totalStars,
        keys,
        hp: Math.max(0, player.hp),
        maxHp: player.maxHp,
        status,
        mechanicLabel: mechNames[mechanicMode],
        abilitiesLabel: abilityTags.join(' · ') || 'Базовый прыжок',
      });
    };
    syncHud();

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = 60 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 40,
          color,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 3,
        });
      }
    };

    const addPopup = (x: number, y: number, text: string, color = '#FACC15') => {
      floatTexts.push({ x, y, text, color, life: 0.9 });
    };

    const overlap = (
      ax: number,
      ay: number,
      aw: number,
      ah: number,
      bx: number,
      by: number,
      bw: number,
      bh: number
    ) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const hurtPlayer = () => {
      if (player.invuln > 0 || status !== 'playing') return;
      player.hp -= 1;
      player.invuln = 1.1;
      sound.playHurt();
      spawnParticles(player.x + 16, player.y + 16, '#EF4444', 12);
      addPopup(player.x + 16, player.y, '-1 ♥', '#EF4444');
      if (mechanicMode !== 'maze') {
        player.vy = -300;
      }
      if (player.hp <= 0) {
        status = 'lost';
      }
      syncHud();
    };

    const step = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (status === 'playing') {
        const k = keysPressed.current;
        const v = virtualInput.current;
        const moveLeft = k['ArrowLeft'] || k['KeyA'] || v.left;
        const moveRight = k['ArrowRight'] || k['KeyD'] || v.right;
        const moveUp = k['ArrowUp'] || k['KeyW'] || k['Space'] || v.up;
        const moveDown = k['ArrowDown'] || k['KeyS'] || v.down;
        const wantAttack = k['KeyE'] || k['KeyF'] || k['Enter'] || v.attack;

        if (player.invuln > 0) player.invuln -= dt;
        if (player.portalCooldown > 0) player.portalCooldown -= dt;
        if (player.slashCooldown > 0) player.slashCooldown -= dt;
        if (player.slashTimer > 0) player.slashTimer -= dt;

        // Sword Slash
        if (heroCaps.hasLaserSword && wantAttack && player.slashCooldown <= 0) {
          player.slashTimer = 0.22;
          player.slashCooldown = 0.36;
          sound.playLaser();
        }

        // Horizontal velocity
        if (autoRun) {
          player.vx = heroCaps.speed * 0.92;
          if (moveLeft) player.vx = heroCaps.speed * 0.35;
          if (moveRight) player.vx = heroCaps.speed * 1.2;
          player.facing = 1;
        } else {
          if (moveLeft && !moveRight) {
            player.vx = -heroCaps.speed;
            player.facing = -1;
          } else if (moveRight && !moveLeft) {
            player.vx = heroCaps.speed;
            player.facing = 1;
          } else {
            player.vx = 0;
          }
        }

        // Vertical velocity (Maze vs Platformer/Space)
        if (mechanicMode === 'maze') {
          if (moveUp && !moveDown) player.vy = -heroCaps.speed;
          else if (moveDown && !moveUp) player.vy = heroCaps.speed;
          else player.vy = 0;
        } else {
          const gravAccel = 1280 * baseGravity;
          player.vy += gravAccel * dt;
          if (player.vy > 720) player.vy = 720;

          const jumpJustPressed = moveUp && !player.jumpHeldLastFrame;
          if (heroCaps.hasJetpack && moveUp) {
            player.vy -= 1750 * dt;
            if (player.vy < -340) player.vy = -340;
            if (Math.random() < 0.4) {
              particles.push({
                x: player.x + 16,
                y: player.y + 32,
                vx: (Math.random() - 0.5) * 40,
                vy: 90 + Math.random() * 60,
                color: '#F97316',
                life: 0.25,
                maxLife: 0.25,
                size: 4,
              });
              sound.playJetpack();
            }
          } else if (jumpJustPressed) {
            if (player.grounded) {
              player.vy = -heroCaps.jumpForce;
              player.grounded = false;
              player.jumpsUsed = 1;
              sound.playJump();
              spawnParticles(player.x + 16, player.y + 32, '#FFFFFF', 5);
            } else if (heroCaps.hasDoubleJump && player.jumpsUsed < 2) {
              player.vy = -heroCaps.jumpForce * 0.92;
              player.jumpsUsed = 2;
              sound.playDoubleJump();
              spawnParticles(player.x + 16, player.y + 30, '#FACC15', 8);
            }
          }
          player.jumpHeldLastFrame = Boolean(moveUp);
        }

        if (heroCaps.trailColor && (Math.abs(player.vx) > 20 || Math.abs(player.vy) > 20)) {
          if (Math.random() < 0.45) {
            particles.push({
              x: player.x + 16,
              y: player.y + 18,
              vx: -player.vx * 0.15,
              vy: (Math.random() - 0.5) * 20,
              color: heroCaps.trailColor,
              life: 0.22,
              maxLife: 0.22,
              size: 4,
            });
          }
        }

        // Update moving platforms & enemies
        for (const ent of entities) {
          if (!ent.alive || ent.collected) continue;
          if (ent.touchCooldown > 0) ent.touchCooldown -= dt;

          if (ent.templateId === 'obj.moving_platform' && ent.moving) {
            const prevX = ent.x;
            ent.x += ent.vx * dt;
            if (Math.abs(ent.x - ent.startX) > 76) {
              ent.vx *= -1;
              ent.x = prevX;
            }
          } else if (ent.isEnemy && ent.moving) {
            const nextX = ent.x + ent.vx * dt;
            const hitsWall = entities.some(
              (other) =>
                other !== ent &&
                other.alive &&
                other.isSolid &&
                overlap(nextX, ent.y + 4, ent.w, ent.h - 8, other.x, other.y, other.w, other.h)
            );
            if (hitsWall || nextX < 0 || nextX + ent.w > LOGICAL_W || Math.abs(nextX - ent.startX) > 120) {
              ent.vx *= -1;
            } else {
              ent.x = nextX;
            }
          }
        }

        // Magnet pull on coins & stars
        if (heroCaps.hasMagnet) {
          for (const ent of entities) {
            if (
              !ent.collected &&
              (ent.templateId === 'obj.coin' || ent.templateId === 'obj.star')
            ) {
              const dx = player.x - ent.x;
              const dy = player.y - ent.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 160 && dist > 1) {
                ent.x += (dx / dist) * 220 * dt;
                ent.y += (dy / dist) * 220 * dt;
              }
            }
          }
        }

        // Move Player X and collide solids
        player.x += player.vx * dt;
        if (player.x < 0) player.x = 0;
        if (player.x + player.w > LOGICAL_W) {
          if (autoRun) {
            player.x = LOGICAL_W - player.w;
          } else {
            player.x = LOGICAL_W - player.w;
          }
        }

        for (const ent of entities) {
          if (!ent.alive || ent.collected || !ent.isSolid) continue;
          if (overlap(player.x, player.y, player.w, player.h, ent.x, ent.y, ent.w, ent.h)) {
            if (ent.templateId === 'obj.door') {
              const canOpen =
                ent.doorMode === 'touch' ||
                (ent.doorMode === 'key' && keys > 0) ||
                (ent.doorMode === 'stars' && stars >= 3);
              if (canOpen) {
                if (ent.doorMode === 'key' && keys > 0) keys -= 1;
                ent.alive = false;
                sound.playDoor();
                spawnParticles(ent.x + 20, ent.y + 20, '#F59E0B', 14);
                addPopup(ent.x + 20, ent.y, 'Открыто!', '#10B981');
                milestoneRef.current?.('open_door');
                syncHud();
                continue;
              } else if (ent.touchCooldown <= 0) {
                ent.touchCooldown = 0.9;
                const hint =
                  ent.doorMode === 'key' ? 'Нужен ключ!' : 'Нужно 3 звезды!';
                addPopup(ent.x + 20, ent.y - 6, hint, '#F97316');
              }
            }
            if (player.vx > 0) player.x = ent.x - player.w;
            else if (player.vx < 0) player.x = ent.x + ent.w;
          }
        }

        // Move Player Y and collide solids
        player.y += player.vy * dt;
        player.grounded = false;

        if (player.y < 0) {
          player.y = 0;
          if (player.vy < 0) player.vy = 0;
        }
        if (player.y > LOGICAL_H + 40) {
          hurtPlayer();
          player.x = (heroCube?.gridX ?? 1) * TILE + 4;
          player.y = (heroCube?.gridY ?? 6) * TILE + 4;
          player.vx = 0;
          player.vy = 0;
        }

        for (const ent of entities) {
          if (!ent.alive || ent.collected || !ent.isSolid) continue;
          if (overlap(player.x, player.y, player.w, player.h, ent.x, ent.y, ent.w, ent.h)) {
            if (ent.templateId === 'obj.door') {
              const canOpen =
                ent.doorMode === 'touch' ||
                (ent.doorMode === 'key' && keys > 0) ||
                (ent.doorMode === 'stars' && stars >= 3);
              if (canOpen) {
                if (ent.doorMode === 'key' && keys > 0) keys -= 1;
                ent.alive = false;
                sound.playDoor();
                spawnParticles(ent.x + 20, ent.y + 20, '#F59E0B', 14);
                milestoneRef.current?.('open_door');
                syncHud();
                continue;
              }
            }
            if (player.vy > 0) {
              player.y = ent.y - player.h;
              player.vy = 0;
              player.grounded = true;
              player.jumpsUsed = 0;
              if (ent.templateId === 'obj.moving_platform' && ent.moving) {
                player.x += ent.vx * dt;
              }
            } else if (player.vy < 0) {
              player.y = ent.y + ent.h;
              player.vy = 0;
            }
          }
        }

        // Sword Hitbox check against enemies
        if (player.slashTimer > 0) {
          const sx = player.facing > 0 ? player.x + player.w : player.x - 36;
          const sy = player.y - 4;
          for (const ent of entities) {
            if (!ent.alive || !ent.isEnemy) continue;
            if (overlap(sx, sy, 36, 40, ent.x, ent.y, ent.w, ent.h)) {
              ent.hp -= 1;
              ent.x += player.facing * 18;
              spawnParticles(ent.x + 20, ent.y + 20, '#22D3EE', 10);
              if (ent.hp <= 0) {
                ent.alive = false;
                score += 30;
                addPopup(ent.x + 20, ent.y, '+30', '#22D3EE');
                milestoneRef.current?.('defeat_enemy');
                syncHud();
              }
            }
          }
        }

        // Non-solid interactions & Logic Chains
        for (const ent of entities) {
          if (!ent.alive || ent.collected || ent.isSolid) continue;
          if (!overlap(player.x, player.y, player.w, player.h, ent.x, ent.y, ent.w, ent.h)) {
            continue;
          }

          // Enemy stomp or hurt
          if (ent.isEnemy) {
            const stomping =
              mechanicMode !== 'maze' &&
              player.vy > 40 &&
              player.y + player.h - player.vy * dt <= ent.y + 16;
            if (stomping) {
              ent.hp -= 1;
              player.vy = -380;
              sound.playSpring();
              spawnParticles(ent.x + 20, ent.y + 20, '#4ADE80', 12);
              if (ent.hp <= 0) {
                ent.alive = false;
                score += 25;
                addPopup(ent.x + 20, ent.y, '+25!', '#4ADE80');
                milestoneRef.current?.('defeat_enemy');
              }
              syncHud();
              continue;
            } else if (ent.hazard) {
              hurtPlayer();
              continue;
            }
          }

          // Spikes hazard check (respects user toggling hazard off!)
          if (ent.templateId === 'obj.spikes') {
            if (ent.hazard) {
              hurtPlayer();
            }
            continue;
          }

          // Spring bounce
          if (ent.templateId === 'obj.spring') {
            if (ent.touchCooldown <= 0) {
              ent.touchCooldown = 0.25;
              player.vy = -ent.bouncePower;
              player.grounded = false;
              player.jumpsUsed = 1;
              sound.playSpring();
              spawnParticles(ent.x + 20, ent.y + 16, '#EC4899', 10);
              addPopup(ent.x + 20, ent.y, 'Прыг!', '#EC4899');
              milestoneRef.current?.('use_spring');
            }
            continue;
          }

          // Portal teleport
          if (ent.templateId === 'obj.portal') {
            if (player.portalCooldown <= 0) {
              const other = entities.find(
                (p) => p !== ent && p.alive && p.templateId === 'obj.portal'
              );
              if (other) {
                player.x = other.x + 4;
                player.y = other.y + 4;
                player.portalCooldown = 0.85;
                sound.playPortal();
                spawnParticles(ent.x + 20, ent.y + 20, '#A78BFA', 12);
                spawnParticles(other.x + 20, other.y + 20, '#A78BFA', 12);
                milestoneRef.current?.('use_portal');
              }
            }
            continue;
          }

          // Execute attached logicChains
          for (const chain of ent.logicChains) {
            if (chain.event.code !== 'on_touch') continue;
            if (chain.condition.code === 'has_key' && keys <= 0) continue;
            if (chain.condition.code === 'stars_3' && stars < 3) continue;

            for (const act of chain.actions) {
              if (act.code === 'add_score') {
                score += ent.scoreValue;
                addPopup(ent.x + 20, ent.y, `+${ent.scoreValue}`, '#FACC15');
                itemsCollected += 1;
              } else if (act.code === 'collect_star') {
                stars += 1;
                score += 25;
                itemsCollected += 1;
                addPopup(ent.x + 20, ent.y, '★ +25', '#FACC15');
                sound.playStar();
              } else if (act.code === 'collect_key') {
                keys += 1;
                addPopup(ent.x + 20, ent.y, 'Ключ!', '#F59E0B');
                sound.playCoin();
              } else if (act.code === 'play_sound') {
                if (ent.templateId === 'obj.coin' || ent.templateId === 'obj.chest') {
                  sound.playCoin();
                }
              } else if (act.code === 'destroy_self') {
                ent.collected = true;
                spawnParticles(ent.x + 20, ent.y + 20, '#FACC15', 10);
              } else if (act.code === 'spawn_coin') {
                entities.push({
                  uid: `${ent.uid}_coin_${Math.random()}`,
                  templateId: 'obj.coin',
                  visual: 'coin',
                  x: ent.x,
                  y: Math.max(20, ent.y - 42),
                  w: TILE,
                  h: TILE,
                  vx: 0,
                  vy: 0,
                  startX: ent.x,
                  startY: ent.y - 42,
                  isSolid: false,
                  isEnemy: false,
                  hazard: false,
                  moving: false,
                  hp: 1,
                  alive: true,
                  collected: false,
                  doorMode: 'touch',
                  bouncePower: 0,
                  scoreValue: 10,
                  logicChains: [
                    {
                      uid: 'spawned',
                      event: { uid: 'e', kind: 'event', code: 'on_touch', label: 'Когда коснулся' },
                      condition: { uid: 'c', kind: 'condition', code: 'always', label: 'Всегда' },
                      actions: [
                        { uid: 'a1', kind: 'action', code: 'add_score', label: 'Дать +10' },
                        { uid: 'a2', kind: 'action', code: 'play_sound', label: 'Звук' },
                        { uid: 'a3', kind: 'action', code: 'destroy_self', label: 'Исчезнуть' },
                      ],
                    },
                  ],
                  touchCooldown: 0,
                });
              } else if (act.code === 'bounce_high') {
                player.vy = -680;
                sound.playSpring();
              } else if (act.code === 'hurt_player') {
                hurtPlayer();
              } else if (act.code === 'win_level') {
                if (status === 'playing') {
                  carriedScoreRef.current = score;
                  status = safeIdx < scenes.length - 1 ? 'level_won' : 'won';
                  sound.playWin();
                  spawnParticles(player.x + 16, player.y + 16, '#10B981', 24);
                  spawnParticles(player.x + 16, player.y + 16, '#FACC15', 20);
                  milestoneRef.current?.('win');
                }
              }
            }
            if (itemsCollected >= 5) {
              milestoneRef.current?.('collect_5');
            }
            syncHud();
          }
        }
      }

      // Update Particles & Floating Text
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.y -= 36 * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatTexts.splice(i, 1);
      }

      // === RENDER ===
      drawBackdrop(ctx, skyTheme, elapsed);

      // Draw Entities
      for (const ent of entities) {
        if (!ent.alive || ent.collected) continue;
        drawEntity(ctx, ent, elapsed);
      }

      // Draw Hero
      if (player.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0) {
        drawHero(ctx, player, heroCaps.visual, heroCaps.hasJetpack, elapsed);
      }

      // Draw Laser Sword Slash
      if (player.slashTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const cx = player.x + (player.facing > 0 ? player.w + 8 : -8);
        const cy = player.y + 16;
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          22,
          player.facing > 0 ? -1.1 : Math.PI - 1.1,
          player.facing > 0 ? 1.1 : Math.PI + 1.1
        );
        ctx.stroke();
        ctx.restore();
      }

      // Draw Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Draw Float Texts
      ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      for (const ft of floatTexts) {
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.fillStyle = '#0F172A';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [rootCube, runSeed, levelIndex]);

  const setVirtual = (key: keyof typeof virtualInput.current, val: boolean) => {
    virtualInput.current[key] = val;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Crisp Top HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-4 py-2.5">
        <div className="flex items-center gap-5 text-sm">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Жизни:</span>
            <span className="font-bold text-rose-600 font-mono-nums">
              {'♥'.repeat(hud.hp)}
              <span className="text-slate-300">{'♥'.repeat(Math.max(0, hud.maxHp - hud.hp))}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Очки:</span>
            <span className="font-bold text-slate-900 font-mono-nums">{hud.score}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Звёзды:</span>
            <span className="font-bold text-amber-600 font-mono-nums">
              {hud.stars}/{hud.totalStars}
            </span>
          </div>
          {hud.keys > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Ключи:</span>
              <span className="font-bold text-amber-700 font-mono-nums">{hud.keys}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          {totalLevels > 1 && (
            <>
              <span className="font-semibold text-indigo-700 font-mono-nums">
                Уровень {levelIndex + 1}/{totalLevels}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{hud.mechanicLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{hud.abilitiesLabel}</span>
          <button
            type="button"
            onClick={() => {
              if (levelIndex === 0) carriedScoreRef.current = 0;
              setRunSeed((s) => s + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Заново
          </button>
        </div>
      </div>

      {/* Playable 2D Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          className="w-full h-auto block aspect-[5/3]"
        />

        {hud.status !== 'playing' && (
          <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-[2px] flex items-center justify-center p-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-sm w-full text-center shadow-lg">
              <h3 className="text-2xl font-bold text-slate-900 mb-1">
                {hud.status === 'level_won'
                  ? `Уровень ${levelIndex + 1} пройден!`
                  : hud.status === 'won'
                    ? totalLevels > 1
                      ? 'Все уровни пройдены!'
                      : 'Уровень пройден!'
                    : 'Попробуй ещё раз!'}
              </h3>
              <p className="text-sm text-slate-600 mb-4">
                {hud.status === 'level_won'
                  ? `Отлично! На счету ${hud.score} очков. Впереди уровень ${levelIndex + 2} из ${totalLevels}.`
                  : hud.status === 'won'
                    ? `Ты набрал ${hud.score} очков и собрал ${hud.stars} из ${hud.totalStars} звёзд.`
                    : 'Герой потерял все сердечки. Ты можешь переиграть или изменить уровень кубиками.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {hud.status === 'level_won' ? (
                  <button
                    type="button"
                    onClick={() => setLevelIndex((idx) => Math.min(totalLevels - 1, idx + 1))}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Следующий уровень
                    <ArrowRightCircle className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      carriedScoreRef.current = 0;
                      setLevelIndex(0);
                      setRunSeed((s) => s + 1);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {totalLevels > 1 && hud.status === 'won' ? 'С 1 уровня' : 'Играть снова'}
                  </button>
                )}
                {onBackToBuild && (
                  <button
                    type="button"
                    onClick={onBackToBuild}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-4 h-4" />
                    В мастерскую
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Touch & Mouse Friendly Arcade Controls + Keyboard Guide */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-4 py-2.5">
        <div className="flex items-center gap-2 select-none">
          <button
            type="button"
            onPointerDown={() => setVirtual('left', true)}
            onPointerUp={() => setVirtual('left', false)}
            onPointerLeave={() => setVirtual('left', false)}
            className="h-10 w-12 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-blue-100 flex items-center justify-center text-slate-800 cursor-pointer"
            aria-label="Влево"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => setVirtual('up', true)}
            onPointerUp={() => setVirtual('up', false)}
            onPointerLeave={() => setVirtual('up', false)}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 flex items-center justify-center gap-1.5 text-white text-sm font-semibold cursor-pointer"
            aria-label="Прыжок или вверх"
          >
            <ArrowUp className="w-4 h-4" />
            Прыжок / Вверх
          </button>
          <button
            type="button"
            onPointerDown={() => setVirtual('down', true)}
            onPointerUp={() => setVirtual('down', false)}
            onPointerLeave={() => setVirtual('down', false)}
            className="h-10 w-12 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-blue-100 flex items-center justify-center text-slate-800 cursor-pointer"
            aria-label="Вниз"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => setVirtual('right', true)}
            onPointerUp={() => setVirtual('right', false)}
            onPointerLeave={() => setVirtual('right', false)}
            className="h-10 w-12 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-blue-100 flex items-center justify-center text-slate-800 cursor-pointer"
            aria-label="Вправо"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => setVirtual('attack', true)}
            onPointerUp={() => setVirtual('attack', false)}
            onPointerLeave={() => setVirtual('attack', false)}
            className="h-10 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 active:bg-amber-700 flex items-center justify-center gap-1.5 text-white text-sm font-semibold cursor-pointer"
            aria-label="Удар мечом"
          >
            <Sword className="w-4 h-4" />
            Удар
          </button>
        </div>
        <div className="text-xs text-slate-500">
          Клавиатура: Стрелки или WASD · Пробел — прыжок/ранец · E — удар мечом
        </div>
      </div>
    </div>
  );
};

function drawBackdrop(ctx: CanvasRenderingContext2D, theme: SkyTheme, t: number) {
  if (theme === 'space') {
    const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = '#E2E8F0';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197) % LOGICAL_W);
      const sy = ((i * 131) % LOGICAL_H);
      const r = (i % 3 === 0 ? 2 : 1.2) + Math.sin(t * 2 + i) * 0.4;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
    // Planet
    ctx.fillStyle = '#4338CA';
    ctx.beginPath();
    ctx.arc(680, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#A5B4FC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(680, 96, 68, 16, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme === 'forest') {
    const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    grad.addColorStop(0, '#064E3B');
    grad.addColorStop(1, '#0F766E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    for (let i = 0; i < 6; i++) {
      const tx = i * 155 + 40;
      ctx.beginPath();
      ctx.moveTo(tx, 140);
      ctx.lineTo(tx - 60, 480);
      ctx.lineTo(tx + 60, 480);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'dungeon') {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= LOGICAL_W; x += TILE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_H);
      ctx.stroke();
    }
    for (let y = 0; y <= LOGICAL_H; y += TILE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_W, y);
      ctx.stroke();
    }
  } else {
    // Sunny Meadow
    const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    grad.addColorStop(0, '#7DD3FC');
    grad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Sun
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(90, 74, 34, 0, Math.PI * 2);
    ctx.fill();

    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 230 + t * 14) % (LOGICAL_W + 120)) - 60;
      const cy = 65 + (i % 2) * 44;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 6, 26, 0, Math.PI * 2);
      ctx.arc(cx + 46, cy, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft Hills
    ctx.fillStyle = '#86EFAC';
    ctx.beginPath();
    ctx.arc(180, 490, 210, Math.PI, 0);
    ctx.arc(580, 500, 240, Math.PI, 0);
    ctx.fill();
  }
}

function drawEntity(ctx: CanvasRenderingContext2D, ent: RuntimeEntity, t: number) {
  const { x, y, w, h, templateId } = ent;
  ctx.save();

  if (templateId === 'obj.platform') {
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 6);
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, w - 2, 11, [6, 6, 2, 2]);
    ctx.fill();
  } else if (templateId === 'obj.moving_platform') {
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 4, w - 2, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(x + 10, y + 14, w - 20, 4);
  } else if (templateId === 'obj.coin') {
    const bob = Math.sin(t * 4 + x * 0.1) * 3;
    const scaleX = 0.65 + Math.abs(Math.cos(t * 3 + x)) * 0.35;
    ctx.translate(x + w / 2, y + h / 2 + bob);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-3, -6, 6, 12);
  } else if (templateId === 'obj.star') {
    const bob = Math.sin(t * 3.5 + x * 0.2) * 3;
    ctx.translate(x + w / 2, y + h / 2 + bob);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * 14, Math.sin(a1) * 14);
      ctx.lineTo(Math.cos(a2) * 6, Math.sin(a2) * 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (templateId === 'obj.spikes') {
    ctx.fillStyle = ent.hazard ? '#EF4444' : '#94A3B8';
    for (let i = 0; i < 3; i++) {
      const sx = x + 4 + i * 11;
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 5.5, y + 4);
      ctx.lineTo(sx + 11, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + h - 5, w - 4, 5);
  } else if (templateId === 'obj.spring') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 6, y + 32, 28, 6);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 32);
    ctx.lineTo(x + 28, y + 25);
    ctx.lineTo(x + 12, y + 18);
    ctx.lineTo(x + 28, y + 12);
    ctx.stroke();
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 6, 32, 8, 4);
    ctx.fill();
  } else if (templateId === 'obj.key') {
    const bob = Math.sin(t * 4) * 3;
    ctx.translate(x, y + bob);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(14, 20, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(20, 17, 15, 5);
    ctx.fillRect(29, 22, 4, 5);
  } else if (templateId === 'obj.door') {
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 5);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(x + w - 10, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (templateId === 'obj.portal') {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(t * 2.5);
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C4B5FD';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-3, -3, 6, 6);
  } else if (templateId === 'obj.chest') {
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 10, 32, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x + 4, y + 18, 32, 4);
    ctx.fillRect(x + 17, y + 16, 6, 8);
  } else if (templateId === 'obj.finish') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 8, y + 4, 4, 34);
    const wave = Math.sin(t * 5) * 2;
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 6);
    ctx.lineTo(x + 36, y + 13 + wave);
    ctx.lineTo(x + 12, y + 22);
    ctx.closePath();
    ctx.fill();
  } else if (ent.isEnemy) {
    const bounce = Math.abs(Math.sin(t * 5 + x * 0.05)) * 3;
    ctx.fillStyle = templateId === 'char.dragon' ? '#EF4444' : '#4ADE80';
    ctx.strokeStyle = templateId === 'char.dragon' ? '#7F1D1D' : '#15803D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 8 - bounce, 32, 28 + bounce, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(x + 14, y + 19 - bounce, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 26, y + 19 - bounce, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  player: { x: number; y: number; w: number; h: number; facing: number },
  visual: string,
  hasJetpack: boolean,
  t: number
) {
  const { x, y, w, h, facing } = player;
  ctx.save();

  if (hasJetpack && visual !== 'rocket') {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(facing > 0 ? x - 5 : x + w - 1, y + 8, 6, 16);
  }

  if (visual === 'knight') {
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(x + 10, y - 5, 12, 6);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x + 5, y + 8, w - 10, 9);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(x + (facing > 0 ? 18 : 8), y + 11, 4, 4);
  } else if (visual === 'robot') {
    ctx.fillStyle = '#3B82F6';
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(x + w / 2, y - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x + 5, y + 7, w - 10, 10);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 9, y + 10, 4, 4);
    ctx.fillRect(x + 19, y + 10, 4, 4);
  } else if (visual === 'rocket') {
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 2, y, w - 4, h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(x + 4, y, w - 8, 9, [9, 9, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 17, 5, 0, Math.PI * 2);
    ctx.fill();
    if (Math.sin(t * 30) > -0.3) {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + h);
      ctx.lineTo(x + w / 2, y + h + 9);
      ctx.lineTo(x + w - 10, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Cat default
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 4);
    ctx.lineTo(x + 8, y - 6);
    ctx.lineTo(x + 14, y + 3);
    ctx.moveTo(x + w - 3, y + 4);
    ctx.lineTo(x + w - 8, y - 6);
    ctx.lineTo(x + w - 14, y + 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    const eyeShift = facing > 0 ? 2 : -2;
    ctx.beginPath();
    ctx.arc(x + 11 + eyeShift, y + 13, 2.3, 0, Math.PI * 2);
    ctx.arc(x + 21 + eyeShift, y + 13, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#BE185D';
    ctx.fillRect(x + 14 + eyeShift, y + 17, 4, 3);
  }

  ctx.restore();
}
