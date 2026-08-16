import { memo, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { animated, useSpring } from '@react-spring/three';
import { useCursor } from '@react-three/drei';
import * as THREE from 'three';
import { cellId, workerAt } from '@santorini/engine';
import type { GameState, Tower, Worker } from '@santorini/engine';
import { useBoard } from '../game/useBoard';
import { useGameStore } from '../state/gameStore';

const SIZE = 5;
const ORIGIN = (SIZE - 1) / 2;
const BLOCK_HEIGHT = 0.3;

export const PLAYER_COLORS = ['#3b82f6', '#f1f5f9'];
const BLOCK_COLOR = '#f0ede6';
const DOME_COLOR = '#8fa7bd';
const TILE_COLOR = '#ded9cf';
const TILE_EDGE = '#c7c0b2';

export function cellToWorld(x: number, y: number): [number, number, number] {
  return [x - ORIGIN, 0, y - ORIGIN];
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
  const { s } = useSpring({
    from: { s: 0 },
    to: { s: 1 },
    config: { tension: 220, friction: 24 },
  });
  return (
    <animated.mesh position={position} scale={[1, s, 1]} castShadow receiveShadow>
      <boxGeometry args={[0.96, BLOCK_HEIGHT, 0.96]} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </animated.mesh>
  );
}

function AnimatedDome({ position }: { position: [number, number, number] }) {
  const { s } = useSpring({
    from: { s: 0 },
    to: { s: 1 },
    config: { tension: 220, friction: 24 },
  });
  return (
    <animated.mesh position={position} scale={s} castShadow>
      <sphereGeometry args={[0.48, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color={DOME_COLOR} roughness={0.5} metalness={0.15} />
    </animated.mesh>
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
    () => new THREE.Vector3(worker.x - ORIGIN, onTop + 0.18, worker.y - ORIGIN),
    [worker.x, worker.y, onTop],
  );
  const spawn = useMemo(
    () => new THREE.Vector3(worker.x - ORIGIN, onTop + 3, worker.y - ORIGIN),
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
      castShadow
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

interface CellTileProps {
  state: GameState;
  x: number;
  y: number;
  target: boolean;
  selectable: boolean;
  onCellClick: () => void;
  onWorkerClick: (workerId: string) => void;
}

const CellTile = memo(function CellTile({
  state,
  x,
  y,
  target,
  selectable,
  onCellClick,
  onWorkerClick,
}: CellTileProps) {
  const [hovered, setHovered] = useState(false);
  const interactive = target || selectable;
  useCursor(hovered && interactive);

  const id = cellId(x, y);
  const tower = state.cells[id]!;
  const occupant = workerAt(state, x, y);
  const selected = state.selectedWorker != null && state.selectedWorker === occupant?.id;

  const color = target
    ? '#4ade80'
    : selectable
      ? '#fbbf24'
      : hovered
        ? '#e5e1d8'
        : TILE_COLOR;

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
  };
  const onPointerOut = () => setHovered(false);

  return (
    <group position={cellToWorld(x, y)}>
      <mesh
        position={[0, 0.005, 0]}
        receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (target) onCellClick();
        }}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
      >
        <boxGeometry args={[1, 0.02, 1]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.98, 0.98]} />
        <meshStandardMaterial color={TILE_EDGE} roughness={1} />
      </mesh>
      <TowerVisuals tower={tower} />
      {occupant && (
        <WorkerFigure
          worker={occupant}
          onTop={tower.level * BLOCK_HEIGHT}
          color={PLAYER_COLORS[state.players.findIndex((p) => p.id === occupant.ownerId)] ?? '#888888'}
          selected={selected}
          onSelect={() => {
            if (selectable) onWorkerClick(occupant.id);
          }}
        />
      )}
    </group>
  );
});

export function Board() {
  const { state, targets, selectable } = useBoard();
  const { place, selectWorker, move, build } = useGameStore();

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
          target={targets.has(id)}
          selectable={selectable.has(id)}
          onCellClick={() => handleCellClick(id)}
          onWorkerClick={handleWorkerClick}
        />,
      );
    }
  }

  return <group>{tiles}</group>;
}