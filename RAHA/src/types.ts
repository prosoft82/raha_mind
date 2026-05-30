export interface Thought {
  id: string;
  text: string;
  timestamp: string;
  color: string;
  x: number; // horizontal coordinate
  y: number; // vertical coordinate
  vx: number; // horizontal speed or velocity
  vy: number; // vertical speed or velocity
  size: number; // size scale multiplier
  rotation: number; // angle of float
  rotationSpeed: number; // spinning velocity
  glowIntensity: number; // glow factor
  fontSize: "sm" | "base" | "lg" | "xl" | "2xl"; // customizable brainstorm text sizing
}

export interface InteractiveParticle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  opacity: number;
  text?: string;
  life: number; // 0.0 to 1.0 life ratio
  decay: number; // speed of fade
  angle?: number;
  spin?: number;
}
