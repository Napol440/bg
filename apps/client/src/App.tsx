import { Scene } from './three/Scene';
import { HUD } from './ui/HUD';

export default function App() {
  return (
    <div className="app">
      <Scene />
      <HUD />
    </div>
  );
}