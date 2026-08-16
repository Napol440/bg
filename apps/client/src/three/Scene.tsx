import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Board } from './Board';

export function Scene() {
  return (
    <Canvas shadows camera={{ position: [0, 9.5, 9.5], fov: 42 }} dpr={[1, 2]}>
      <color attach="background" args={['#7cc4ea']} />
      <fog attach="fog" args={['#7cc4ea', 16, 28]} />

      <ambientLight intensity={0.55} />
      <directionalLight
        position={[6, 12, 6]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <directionalLight position={[-6, 6, -4]} intensity={0.35} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#3fa9e0" roughness={0.9} />
      </mesh>

      <Suspense fallback={null}>
        <Board />
      </Suspense>

      <OrbitControls
        target={[0, 0, 0]}
        maxPolarAngle={Math.PI / 2.15}
        minDistance={5}
        maxDistance={18}
        enablePan={false}
        enableDamping
      />
    </Canvas>
  );
}