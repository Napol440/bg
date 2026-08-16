import { memo, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { useCursor, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { cellId } from '@santorini/engine';
import type { GameState, Tower, Worker } from '@santorini/engine';
import { useBoard } from '../game/useBoard';
import { useGameStore } from '../state/gameStore';

const SIZE = 5;
const ORIGIN = (SIZE - 1) / 2;
const BLOCK_HEIGHT = 0.3;

export const PLAYER_COLORS = ['#3b82f6', '#f1f5f9'];
const BLOCK_COLOR = '#f0ede6';
const DOME_COLOR = '#8fa7bd';
const GRID_COLOR = '#7c7f87';
const TILE_TEXTURE_URL = `${import.meta.env.BASE_URL}tiles/plan-tile.jpg`;

/** Stable pseudo-random texture rotation per cell, from its coordinates. */
function tileRotation(x: number, y: number): number {
  const seed = x * 7 + y * 13 + 1;
  const h = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (h - Math.floor(h)) * Math.PI * 2;
}

export function cellToWorld(x: number, y: number): [number, number, number] {
  return [x - ORIGIN, 0, y - ORIGIN];
}

/** Thin grid lines drawn over the tile tops (row/column boundaries). */
function BoardGrid() {
  const lines = [];
  const span = SIZE;
  for (let i = 0; i <= SIZE; i++) {
    const at = i - SIZE / 2;
    lines.push(
      <mesh key={`v${i}`} position={[at, 0.025, 0]}>
        <boxGeometry args={[0.035, 0.035, span]} />
        <meshStandardMaterial color={GRID_COLOR} roughness={0.9} />
      </mesh>,
      <mesh key={`h${i}`} position={[0, 0.025, at]}>
        <boxGeometry args={[span, 0.035, 0.035]} />
        <meshStandardMaterial color={GRID_COLOR} roughness={0.9} />
      </mesh>,
    );
  }
  return <group>{lines}</group>;
}

/** Tower blocks + dome for one cell, animated in on build. */
function TowerVisuals({ tower }: { tower: Tower }) {
  const blocks = [];
  for (let level = 1; level <= tower.level; level++) {
    blocks.push(
      <AnimatedBlock
        key={`b${level}`}
        position={[0, (level - 1) * BLOCK_HEIGHT + BLOCK_HEIGHT / 2, 0]}
        color={BLOCK_COLOR}
      />,
    );
  }
  if (tower.hasDome) {
    blocks.push(
      <AnimatedDome
        key="dome"
        position={[0, tower.level * BLOCK_HEIGHT + 0.05, 0]}
      />,
    );
  }
  return <group>{blocks}</group>;
}

function AnimatedBlock({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    t.current = Math.min(1, t.current + delta * 3);
    m.scale.y = t.current;
  });

  return (
    <mesh
      ref={mesh}
      position={position}
      scale={[1, 0, 1]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.96, BLOCK_HEIGHT, 0.96]} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

function AnimatedDome({ position }: { position: [number, number, number] }) {
  const mesh = useRef<THREE.Mesh>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    t.current = Math.min(1, t.current + delta * 3);
    m.scale.setScalar(t.current);
  });

  return (
    <mesh ref={mesh} position={position} scale={0} castShadow>
      <sphereGeometry args={[0.48, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color={DOME_COLOR} roughness={0.5} metalness={0.15} />
    </mesh>
  );
}

/** A player's worker figure, smoothly lerped between board positions. */
function WorkerFigure({
  worker,
  onTop,
  color,
  selected,
  onSelect,
}: {
  worker: Worker;
  onTop: number;
  color: string;
  selected: boolean;
  onSelect?: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const landed = useRef(false);
  const target = useMemo(
    () =>
      new THREE.Vector3(
        worker.x - ORIGIN,
        onTop + 0.18,
        worker.y - ORIGIN,
      ),
    [worker.x, worker.y, onTop],
  );
  const spawn = useMemo(
    () =>
      new THREE.Vector3(worker.x - ORIGIN, onTop + 3, worker.y - ORIGIN),
    [worker.x, worker.y, onTop],
  );

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (!landed.current) {
      g.position.copy(spawn);
      landed.current = true;
    } else {
      g.position.lerp(target, Math.min(1, delta * 7));
    }
  });

  return (
    <group
      ref={group}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect?.();
      }}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.26, 0.34, 32]} />
          <meshBasicMaterial color="#22c55e" />
        </mesh>
      )}
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.15, 0.2, 20]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.27, 0]} castShadow>
        <sphereGeometry args={[0.12, 20, 16]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** All placed workers, positioned in world space so they slide between cells. */
function WorkersLayer({ onWorkerClick }: { onWorkerClick: (id: string) => void }) {
  const state = useGameStore((s) => s.game.state);
  const placed = Object.values(state.workers).filter((w) => w.x >= 0);

  return (
    <group>
      {placed.map((worker) => {
        const tower = state.cells[cellId(worker.x, worker.y)]!;
        const ownerIndex = state.players.findIndex(
          (p) => p.id === worker.ownerId,
        );
        return (
          <WorkerFigure
            key={worker.id}
            worker={worker}
            onTop={tower.level * BLOCK_HEIGHT}
            color={PLAYER_COLORS[ownerIndex] ?? '#888888'}
            selected={state.selectedWorker === worker.id}
            onSelect={() => onWorkerClick(worker.id)}
          />
        );
      })}
    </group>
  );
}

interface CellTileProps {
  state: GameState;
  x: number;
  y: number;
  texture: THREE.Texture;
  angle: number;
  target: boolean;
  selectable: boolean;
  onCellClick: () => void;
}

const CellTile = memo(function CellTile({
  state,
  x,
  y,
  texture,
  angle,
  target,
  selectable,
  onCellClick,
}: CellTileProps) {
  const [hovered, setHovered] = useState(false);
  const interactive = target || selectable;
  useCursor(hovered && interactive);

  const id = cellId(x, y);
  const tower = state.cells[id]!;

  const tex = useMemo(() => {
    const t = texture.clone();
    t.center.set(0.5, 0.5);
    t.rotation = angle;
    t.needsUpdate = true;
    return t;
  }, [texture, angle]);

  const overlay = target
    ? { color: '#4ade80', opacity: 0.5 }
    : selectable
      ? { color: '#fbbf24', opacity: 0.5 }
      : hovered && interactive
        ? { color: '#ffffff', opacity: 0.3 }
        : null;

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
  };
  const onPointerOut = () => setHovered(false);

  return (
    <group
      position={cellToWorld(x, y)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (target) onCellClick();
      }}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[1, 0.02, 1]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      {overlay && (
        <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.98, 0.98]} />
          <meshBasicMaterial
            color={overlay.color}
            transparent
            opacity={overlay.opacity}
            depthWrite={false}
          />
        </mesh>
      )}
      <TowerVisuals tower={tower} />
    </group>
  );
});

export function Board() {
  const { state, targets, selectable } = useBoard();
  const { place, selectWorker, move, build } = useGameStore();
  const tileTexture = useTexture(TILE_TEXTURE_URL);

  const handleCellClick = (id: string) => {
    if (state.phase === 'setup') place(id);
    else if (state.phase === 'select-move') move(id);
    else if (state.phase === 'select-build') build(id);
  };

  const handleWorkerClick = (workerId: string) => {
    if (state.phase === 'select-worker') selectWorker(workerId);
  };

  const tiles = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const id = cellId(x, y);
      tiles.push(
        <CellTile
          key={id}
          state={state}
          x={x}
          y={y}
          texture={tileTexture}
          angle={tileRotation(x, y)}
          target={targets.has(id)}
          selectable={selectable.has(id)}
          onCellClick={() => handleCellClick(id)}
        />,
      );
    }
  }

  return (
    <group>
      {tiles}
      <BoardGrid />
      <WorkersLayer onWorkerClick={handleWorkerClick} />
    </group>
  );
}