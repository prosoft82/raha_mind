import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, 
  Wind, 
  Trash2, 
  Volume2, 
  VolumeX, 
  Mic, 
  X, 
  Plus, 
  Clock, 
  Type,
  Snowflake,
  Magnet,
  Pause,
  Play
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Thought, InteractiveParticle } from "./types";

export default function App() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  
  // Interactive creation modal
  const [isCreatorOpen, setIsCreatorOpen] = useState<boolean>(false);
  const [thoughtText, setThoughtText] = useState<string>("");
  const [selectedFontSize, setSelectedFontSize] = useState<"sm" | "base" | "lg" | "xl" | "2xl">("base");
  const [selectedColor, setSelectedColor] = useState<string>("#a78bfa"); // default violet
  
  // Audio controls
  const [isSoundOn, setIsSoundOn] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [isListening, setIsListening] = useState<boolean>(false);

  // Constellation / Theme selection state (Change cosmic particle styles)
  const [cosmicTheme, setCosmicTheme] = useState<"aurora" | "supernova" | "abyss">("aurora");

  // Detail/Edit Drawer for inspecting or modifying a thought
  const [selectedThought, setSelectedThought] = useState<Thought | null>(null);
  const [editText, setEditText] = useState<string>("");

  // Interactive Physics Options
  const [isPhysicsPaused, setIsPhysicsPaused] = useState<boolean>(false);
  const [isMagnetOn, setIsMagnetOn] = useState<boolean>(true);

  const isPhysicsPausedRef = useRef<boolean>(false);
  useEffect(() => {
    isPhysicsPausedRef.current = isPhysicsPaused;
  }, [isPhysicsPaused]);

  const isMagnetOnRef = useRef<boolean>(true);
  useEffect(() => {
    isMagnetOnRef.current = isMagnetOn;
  }, [isMagnetOn]);

  // Pointer/Mouse Drag and Drop controllers in 60fps Ref Decoupling
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const draggedIdRef = useRef<string | null>(null);
  const dragInfoRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    pointerX: number;
    pointerY: number;
    lastPointerX: number;
    lastPointerY: number;
    lastTime: number;
    hasMoved: boolean;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<InteractiveParticle[]>([]);
  const mouseRef = useRef<{ x: number; y: number }>({ x: -1000, y: -1000 });

  // Use a highly performant coordinates ref to decouple physics updates from React re-renders. 
  // This achieves buttery-smooth 60fps floating animations and avoids UI lag or dropped cards on mobile.
  const positionsRef = useRef<Record<string, {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rotation: number;
    rotationSpeed: number;
  }>>({});

  // 1. Initial configuration setup on mount
  useEffect(() => {
    const saved = localStorage.getItem("raha_stellar_thoughts");
    const parsed: Thought[] = saved ? JSON.parse(saved) : [];
    
    const isMobile = window.innerWidth < 640;
    const cardW = isMobile ? 170 : 250;
    const cardH = isMobile ? 110 : 140;
    
    // Assign coordinates and physical velocities to let them float beautifully
    const mapped = parsed.map((t) => {
      const x = t.x !== undefined ? t.x : Math.max(20, Math.random() * (window.innerWidth - cardW - 20));
      const y = t.y !== undefined ? t.y : Math.max(100, Math.random() * (window.innerHeight - cardH - 140));
      const vx = t.vx !== undefined ? t.vx : (Math.random() - 0.5) * 0.4;
      const vy = t.vy !== undefined ? t.vy : (Math.random() - 0.5) * 0.4;
      const rotation = t.rotation !== undefined ? t.rotation : (Math.random() - 0.5) * 6;
      const rotationSpeed = t.rotationSpeed !== undefined ? t.rotationSpeed : (Math.random() - 0.5) * 0.05;

      // Ensure positionsRef is populated immediately
      positionsRef.current[t.id] = { x, y, vx, vy, rotation, rotationSpeed };

      return {
        ...t,
        fontSize: t.fontSize || "base",
        x,
        y,
        vx,
        vy,
        rotation,
        rotationSpeed,
        glowIntensity: t.glowIntensity !== undefined ? t.glowIntensity : Math.random() * 0.4 + 0.4,
        size: t.size !== undefined ? t.size : 1
      };
    });
    
    setThoughts(mapped);

    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("fa-IR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Synchronize positions ref with incoming/outgoing thoughts from outside edits
  useEffect(() => {
    const isMobile = window.innerWidth < 640;
    const cardW = isMobile ? 170 : 250;
    const cardH = isMobile ? 110 : 140;

    thoughts.forEach((t) => {
      if (!positionsRef.current[t.id]) {
        positionsRef.current[t.id] = {
          x: t.x !== undefined ? t.x : Math.max(20, Math.random() * (window.innerWidth - cardW - 20)),
          y: t.y !== undefined ? t.y : Math.max(100, Math.random() * (window.innerHeight - cardH - 140)),
          vx: t.vx !== undefined ? t.vx : (Math.random() - 0.5) * 0.4,
          vy: t.vy !== undefined ? t.vy : (Math.random() - 0.5) * 0.4,
          rotation: t.rotation !== undefined ? t.rotation : (Math.random() - 0.5) * 6,
          rotationSpeed: t.rotationSpeed !== undefined ? t.rotationSpeed : (Math.random() - 0.5) * 0.05,
        };
      }
    });

    // Remove deleted cards
    const thoughtIds = new Set(thoughts.map(t => t.id));
    Object.keys(positionsRef.current).forEach((id) => {
      if (!thoughtIds.has(id)) {
        delete positionsRef.current[id];
      }
    });
  }, [thoughts]);

  // Sound Engine (Web Audio API)
  const playGlassChime = (frequencyMultiplier = 1) => {
    if (!isSoundOn) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
      const baseFreq = scale[Math.floor(Math.random() * scale.length)];
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * frequencyMultiplier, ctx.currentTime);

      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.1);
    } catch {}
  };

  const playShatterSound = () => {
    if (!isSoundOn) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.frequency.setValueAtTime(950, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.4);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {}
  };

  const startVoiceDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      console.warn("Speech recognition is not supported in this frame.");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = "fa-IR";
    rec.continuous = false;
    rec.interimResults = false;

    rec.onstart = () => {
      setIsListening(true);
      if (isSoundOn) playGlassChime(1.5);
    };

    rec.onend = () => {
      setIsListening(false);
    };

    rec.onerror = () => {
      setIsListening(false);
    };

    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setThoughtText((prev) => (prev ? prev + " " + transcript : transcript));
    };

    rec.start();
  };

  // Drag and drop Pointer event handlers (mouse & touch)
  const handlePointerDown = (id: string, e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("textarea")) return;

    // Capture the pointer stream to this card target to track movement outside card boundary
    e.currentTarget.setPointerCapture(e.pointerId);

    const pos = positionsRef.current[id];
    if (!pos) return;

    pos.vx = 0;
    pos.vy = 0;
    pos.rotationSpeed = 0;

    dragInfoRef.current = {
      id,
      startX: pos.x,
      startY: pos.y,
      pointerX: e.clientX,
      pointerY: e.clientY,
      lastPointerX: e.clientX,
      lastPointerY: e.clientY,
      lastTime: performance.now(),
      hasMoved: false,
    };
    setDraggedId(id);
    draggedIdRef.current = id;
    playGlassChime(1.4);
  };

  const handlePointerMove = (id: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggedId !== id || !dragInfoRef.current) return;
    const info = dragInfoRef.current;
    const pos = positionsRef.current[id];
    if (!pos) return;

    const dx = e.clientX - info.pointerX;
    const dy = e.clientY - info.pointerY;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      info.hasMoved = true;
    }

    pos.x = info.startX + dx;
    pos.y = info.startY + dy;

    // Direct DOM update for ultimate responsiveness
    const cardNode = document.getElementById(`card-${id}`);
    if (cardNode) {
      cardNode.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0px) rotate(${pos.rotation}deg)`;
    }

    // Dynamic throw velocity estimation
    const now = performance.now();
    const elapsed = now - info.lastTime;
    if (elapsed > 10) {
      pos.vx = ((e.clientX - info.lastPointerX) / elapsed) * 16.666;
      pos.vy = ((e.clientY - info.lastPointerY) / elapsed) * 16.666;

      const cap = 4.0;
      pos.vx = Math.max(-cap, Math.min(cap, pos.vx));
      pos.vy = Math.max(-cap, Math.min(cap, pos.vy));

      info.lastPointerX = e.clientX;
      info.lastPointerY = e.clientY;
      info.lastTime = now;
    }
  };

  const handlePointerUp = (id: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggedId !== id) return;
    e.currentTarget.releasePointerCapture(e.pointerId);

    const info = dragInfoRef.current;
    const pos = positionsRef.current[id];
    const thoughtItem = thoughts.find((t) => t.id === id);

    if (pos) {
      // Retain custom rotation or spin in response to throw speed
      pos.rotationSpeed = (Math.random() - 0.5) * 0.05 + pos.vx * 0.015;
      pos.vx *= 0.85;
      pos.vy *= 0.85;

      const cardW = window.innerWidth < 640 ? 170 : 250;
      const cardH = window.innerWidth < 640 ? 110 : 140;

      // Ignite sparks!
      triggerInteractiveSparks(10, pos.x + cardW / 2, pos.y + cardH / 2, thoughtItem?.color || "#a78bfa");
      playGlassChime(1.1);
    }

    // Clear dragging tracker
    dragInfoRef.current = null;
    setDraggedId(null);
    draggedIdRef.current = null;

    // Only configure/open Edit screen if they actually tapped/clicked the item without dragging it
    if (info && !info.hasMoved && thoughtItem) {
      setSelectedThought(thoughtItem);
      setEditText(thoughtItem.text);
      setSelectedFontSize(thoughtItem.fontSize || "base");
      playGlassChime(1.2);
    }
  };

  // 2. Performant floating physics update loop with dynamic anti-overlapping logic
  useEffect(() => {
    let frameId: number;
    let lastTime = performance.now();

    const updatePhysics = () => {
      const now = performance.now();
      const dt = Math.min(3, (now - lastTime) / 16.666); 
      lastTime = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      
      const isMobile = w < 640;
      const cardW = isMobile ? 170 : 250;
      const cardH = isMobile ? 110 : 140;

      // A. Collision resolution / Magnetic repulsion engine preventing cards overlapping
      const keys = Object.keys(positionsRef.current);
      for (let i = 0; i < keys.length; i++) {
        for (let j = i + 1; j < keys.length; j++) {
          const idA = keys[i];
          const idB = keys[j];
          const posA = positionsRef.current[idA];
          const posB = positionsRef.current[idB];
          if (!posA || !posB) continue;

          // Compute distance of their geometric centers
          const ax_c = posA.x + cardW / 2;
          const ay_c = posA.y + cardH / 2;
          const bx_c = posB.x + cardW / 2;
          const by_c = posB.y + cardH / 2;

          const dx = bx_c - ax_c;
          const dy = by_c - ay_c;
          const distance = Math.max(1, Math.sqrt(dx * dx + dy * dy));

          // Minimum dynamic spacing bound
          const minDistance = isMobile ? 130 : 205;
          if (distance < minDistance) {
            const overlap = minDistance - distance;
            // Elastic factor
            const force = (isMobile ? 0.045 : 0.038) * overlap;
            
            const nx = dx / distance;
            const ny = dy / distance;

            const rx = nx * force;
            const ry = ny * force;

            // Direct push apart
            if (draggedIdRef.current === idA) {
              posB.x += rx * 1.4;
              posB.y += ry * 1.4;
              posB.vx += nx * 0.06;
              posB.vy += ny * 0.06;
            } else if (draggedIdRef.current === idB) {
              posA.x -= rx * 1.4;
              posA.y -= ry * 1.4;
              posA.vx -= nx * 0.06;
              posA.vy -= ny * 0.06;
            } else {
              posA.x -= rx * 0.5;
              posA.y -= ry * 0.5;
              posB.x += rx * 0.5;
              posB.y += ry * 0.5;

              posA.vx -= nx * 0.012;
              posA.vy -= ny * 0.012;
              posB.vx += nx * 0.012;
              posB.vy += ny * 0.012;
            }
          }
        }
      }

      // B. Motion update and bounds check
      Object.keys(positionsRef.current).forEach((id) => {
        const pos = positionsRef.current[id];
        if (!pos) return;

        const isCurrentlyDragged = id === draggedIdRef.current;
        const isHovered = id === hoveredId;
        const speedMultiplier = isHovered ? 0.12 : 1.0; 

        if (isPhysicsPausedRef.current && !isCurrentlyDragged) {
          // Bring to a gentle stop under global freeze conditions
          pos.vx *= 0.85;
          pos.vy *= 0.85;
          pos.rotationSpeed *= 0.85;
        } else if (!isCurrentlyDragged) {
          // Gravitation effect pulling slightly near cursor coordinates if enabled
          let dx = mouseRef.current.x - (pos.x + cardW / 2);
          let dy = mouseRef.current.y - (pos.y + cardH / 2);
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          let ax = 0;
          let ay = 0;

          if (isMagnetOnRef.current && distance < 250 && distance > 10) {
            const pullForce = 0.0016 * (1 - distance / 250);
            ax = (dx / distance) * pullForce;
            ay = (dy / distance) * pullForce;
          }

          pos.vx = (pos.vx + ax) * 0.998; 
          pos.vy = (pos.vy + ay) * 0.998;

          const maxSpeed = 1.35;
          const currentSpeed = Math.sqrt(pos.vx * pos.vx + pos.vy * pos.vy);
          if (currentSpeed > maxSpeed) {
            pos.vx = (pos.vx / currentSpeed) * maxSpeed;
            pos.vy = (pos.vy / currentSpeed) * maxSpeed;
          }
        }

        // Apply physical changes on non-dragged or released items
        pos.x += pos.vx * dt * speedMultiplier;
        pos.y += pos.vy * dt * speedMultiplier;
        pos.rotation += pos.rotationSpeed * dt * speedMultiplier;

        // Bouncing logic near margins
        if (pos.x < 10) {
          pos.x = 10;
          pos.vx = Math.abs(pos.vx) * 0.88 + 0.02;
        } else if (pos.x > w - cardW - 10) {
          pos.x = w - cardW - 10;
          pos.vx = -Math.abs(pos.vx) * 0.88 - 0.02;
        }

        if (pos.y < 80) { 
          pos.y = 80;
          pos.vy = Math.abs(pos.vy) * 0.88 + 0.02;
        } else if (pos.y > h - cardH - 120) { 
          pos.y = h - cardH - 120;
          pos.vy = -Math.abs(pos.vy) * 0.88 - 0.02;
        }

        // Apply visual updates directly to style node bypassing React re-rendering bottleneck
        const cardNode = document.getElementById(`card-${id}`);
        if (cardNode) {
          cardNode.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0px) rotate(${pos.rotation}deg)`;
        }
      });

      frameId = requestAnimationFrame(updatePhysics);
    };

    frameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(frameId);
  }, [hoveredId]);

  // Starfield backdrop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    particlesRef.current = [];
    const colorsList = {
      aurora: ["rgba(168, 85, 247, 0.35)", "rgba(52, 211, 153, 0.3)", "rgba(56, 189, 248, 0.3)"],
      supernova: ["rgba(251, 146, 60, 0.35)", "rgba(244, 63, 94, 0.35)", "rgba(253, 224, 71, 0.3)"],
      abyss: ["rgba(129, 140, 248, 0.3)", "rgba(6, 182, 212, 0.35)", "rgba(244, 63, 94, 0.25)"]
    };

    const currentColors = colorsList[cosmicTheme];

    // Constellation stars setup
    for (let i = 0; i < 85; i++) {
      particlesRef.current.push({
        id: "star_" + i + Math.random(),
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.14,
        vy: (Math.random() - 0.5) * 0.14,
        size: Math.random() * 2.0 + 0.4,
        color: currentColors[i % currentColors.length],
        opacity: Math.random() * 0.6 + 0.2,
        life: 1,
        decay: 0,
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const maxDistance = 130;
      const spaceStars = particlesRef.current.filter((p) => p.decay === 0);
      
      for (let i = 0; i < spaceStars.length; i++) {
        for (let j = i + 1; j < spaceStars.length; j++) {
          const dx = spaceStars[i].x - spaceStars[j].x;
          const dy = spaceStars[i].y - spaceStars[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < maxDistance) {
            ctx.beginPath();
            ctx.moveTo(spaceStars[i].x, spaceStars[i].y);
            ctx.lineTo(spaceStars[j].x, spaceStars[j].y);
            
            let alpha = 0.12 * (1 - dist / maxDistance);
            if (cosmicTheme === "aurora") {
              ctx.strokeStyle = `rgba(168, 85, 247, ${alpha})`;
            } else if (cosmicTheme === "supernova") {
              ctx.strokeStyle = `rgba(251, 146, 60, ${alpha})`;
            } else {
              ctx.strokeStyle = `rgba(6, 182, 212, ${alpha})`;
            }
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.decay > 0) {
          p.life -= p.decay;
        }

        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.decay > 0 ? p.life * p.opacity : p.opacity;

        if (p.text) {
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.font = "bold 13px Vazirmatn, sans-serif";
          ctx.fillText(p.text, p.x, p.y);
        } else {
          ctx.beginPath();
          ctx.shadowBlur = p.size * 3;
          ctx.shadowColor = p.color;
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (p.decay === 0) {
          if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
          if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        }
      });

      particlesRef.current = particlesRef.current.filter((p) => p.decay === 0 || p.life > 0);
      animId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animId);
    };
  }, [cosmicTheme]);

  const triggerInteractiveSparks = (count: number, startX: number, startY: number, color: string) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        id: "spark_" + Date.now() + "_" + Math.random(),
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5 - 1.2, 
        size: Math.random() * 2.8 + 0.8,
        color: color,
        opacity: 0.95,
        life: 1.0,
        decay: Math.random() * 0.035 + 0.015,
      });
    }
  };

  const triggerTextShatterAction = (words: string[], startX: number, startY: number, color: string) => {
    words.forEach((word) => {
      particlesRef.current.push({
        id: "word_" + Date.now() + "_" + Math.random(),
        x: startX + (Math.random() - 0.5) * 50,
        y: startY + (Math.random() - 0.5) * 50,
        vx: (Math.random() - 0.5) * 2.5,
        vy: (Math.random() - 0.5) * 2 - 1.5, 
        size: 13,
        color: color,
        opacity: 0.9,
        text: word,
        life: 1.0,
        decay: Math.random() * 0.016 + 0.012,
      });
    });
  };

  const handleCanvasInteraction = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).id === "raha_cosmic_canvas") {
      const colors = ["#a78bfa", "#f87171", "#38bdf8", "#fb923c", "#34d399"];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      triggerInteractiveSparks(15, e.clientX, e.clientY, randomColor);
      playGlassChime(1.15);
    }
  };

  // Add standard brainstorm card
  const addFloatingThought = () => {
    if (thoughtText.trim() === "") return;
    playGlassChime(1.0);

    const isMobile = window.innerWidth < 640;
    const cardW = isMobile ? 170 : 250;
    const cardH = isMobile ? 110 : 140;

    const spawnX = Math.max(20, Math.min(window.innerWidth - cardW - 20, window.innerWidth / 2 - cardW / 2 + (Math.random() - 0.5) * (isMobile ? 50 : 120)));
    const spawnY = Math.max(100, Math.min(window.innerHeight - cardH - 140, window.innerHeight / 2 - cardH / 2 + (Math.random() - 0.5) * (isMobile ? 50 : 120)));

    const vx = (Math.random() - 0.5) * 0.5 || 0.2;
    const vy = (Math.random() - 0.5) * 0.5 || -0.2;
    const rotation = (Math.random() - 0.5) * 5;
    const rotationSpeed = (Math.random() - 0.5) * 0.05;

    const newThought: Thought = {
      id: "thought_" + Date.now(),
      text: thoughtText,
      timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
      color: selectedColor,
      x: spawnX,
      y: spawnY,
      vx,
      vy,
      rotation,
      rotationSpeed,
      glowIntensity: Math.random() * 0.5 + 0.5,
      size: 1.0,
      fontSize: selectedFontSize
    };

    // Store in physical ref immediately to start animating on the next physics loop cycle
    positionsRef.current[newThought.id] = {
      x: spawnX,
      y: spawnY,
      vx,
      vy,
      rotation,
      rotationSpeed
    };

    // Sparks
    triggerTextShatterAction(thoughtText.split(/\s+/).slice(0, 8), spawnX + cardW / 2, spawnY + cardH / 2, selectedColor);
    triggerInteractiveSparks(25, spawnX + cardW / 2, spawnY + cardH / 2, selectedColor);

    const updated = [newThought, ...thoughts];
    setThoughts(updated);
    localStorage.setItem("raha_stellar_thoughts", JSON.stringify(updated));

    setThoughtText("");
    setIsCreatorOpen(false);
  };

  const changeCardFontSize = (id: string, action: "increase" | "decrease", e: React.MouseEvent) => {
    e.stopPropagation();
    playGlassChime(1.4);
    const sizeHierarchy: ("sm" | "base" | "lg" | "xl" | "2xl")[] = ["sm", "base", "lg", "xl", "2xl"];
    
    const updated = thoughts.map((t) => {
      if (t.id === id) {
        let currentIdx = sizeHierarchy.indexOf(t.fontSize || "base");
        if (action === "increase" && currentIdx < sizeHierarchy.length - 1) {
          currentIdx++;
        } else if (action === "decrease" && currentIdx > 0) {
          currentIdx--;
        }
        return { ...t, fontSize: sizeHierarchy[currentIdx] };
      }
      return t;
    });
    setThoughts(updated);
    localStorage.setItem("raha_stellar_thoughts", JSON.stringify(updated));
  };

  // Immediate cosmic shatter release
  const handleIndividualShatter = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playShatterSound();
    
    const pos = positionsRef.current[id];
    const thought = thoughts.find((t) => t.id === id);
    const color = thought?.color || "#a78bfa";

    const isMobile = window.innerWidth < 640;
    const cardW = isMobile ? 170 : 250;
    const cardH = isMobile ? 110 : 140;

    const posX = pos ? pos.x : (window.innerWidth / 2);
    const posY = pos ? pos.y : (window.innerHeight / 2);

    triggerTextShatterAction(["رهــــــــا", "پاک شد"], posX + cardW / 2, posY + cardH / 2, color);
    triggerInteractiveSparks(35, posX + cardW / 2, posY + cardH / 2, color);

    // Evaporate physical ref
    delete positionsRef.current[id];

    const filtered = thoughts.filter((t) => t.id !== id);
    setThoughts(filtered);
    localStorage.setItem("raha_stellar_thoughts", JSON.stringify(filtered));

    if (selectedThought?.id === id) {
      setSelectedThought(null);
    }
  };

  const updateThoughtContent = () => {
    if (!selectedThought) return;
    playGlassChime(1.1);

    const updated = thoughts.map((t) => {
      if (t.id === selectedThought.id) {
        return { 
          ...t, 
          text: editText,
          fontSize: selectedFontSize
        };
      }
      return t;
    });
    
    setThoughts(updated);
    localStorage.setItem("raha_stellar_thoughts", JSON.stringify(updated));
    setSelectedThought(null);
  };

  const getFontSizeClass = (sz: "sm" | "base" | "lg" | "xl" | "2xl") => {
    switch (sz) {
      case "sm": return "text-[10px] sm:text-xs";
      case "base": return "text-xs sm:text-sm";
      case "lg": return "text-sm sm:text-base";
      case "xl": return "text-base sm:text-lg";
      case "2xl": return "text-lg sm:text-xl";
      default: return "text-xs sm:text-sm";
    }
  };

  const getFontSizeFriendlyName = (sz: "sm" | "base" | "lg" | "xl" | "2xl") => {
    switch (sz) {
      case "sm": return "خیلی کوچک";
      case "base": return "معمولی";
      case "lg": return "بزرگ";
      case "xl": return "خیلی بزرگ";
      case "2xl": return "فوق‌العاده بزرگ";
      default: return "متوسط";
    }
  };

  return (
    <div 
      id="raha_cosmic_space" 
      onMouseMove={(e) => {
        mouseRef.current = { x: e.clientX, y: e.clientY };
      }}
      onMouseLeave={() => {
        mouseRef.current = { x: -1000, y: -1000 };
      }}
      onClick={handleCanvasInteraction}
      className="min-h-screen ambient-glow flex flex-col relative overflow-hidden"
    >
      {/* Interactive Starfield backdrop */}
      <canvas 
        id="raha_cosmic_canvas" 
        ref={canvasRef} 
        className="absolute inset-0 z-0 pointer-events-auto" 
      />

      {/* 1. Header Navigation */}
      <header id="raha_top_bar" className="relative z-10 w-full px-6 py-4 flex items-center justify-between border-b border-white/5 bg-black/30 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/10">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-white via-indigo-100 to-indigo-200">
              رَهـــــا • بارش فکری ستاره‌ای
            </h1>
            <p className="text-[10px] text-gray-400 font-mono tracking-widest uppercase">
              COSMIC REALTIME BRAINSTORM SPACE
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden lg:flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 text-xs">
            <span className="text-[10px] pr-2 text-gray-400 font-bold">بافت ستاره‌ها:</span>
            {[
              { id: "aurora", label: "بنفش", active: "bg-purple-600/25 text-purple-300 border border-purple-500/20" },
              { id: "supernova", label: "سرخ نواختر", active: "bg-rose-600/25 text-rose-300 border border-rose-500/20" },
              { id: "abyss", label: "خلأ عمیق", active: "bg-cyan-600/25 text-cyan-300 border border-cyan-500/20" }
            ].map((th) => (
              <button
                key={th.id}
                onClick={() => {
                  setCosmicTheme(th.id as any);
                  playGlassChime(1.3);
                }}
                className={`py-1 px-2.5 rounded-lg text-[11px] font-bold transition duration-200 ${
                  cosmicTheme === th.id ? th.active : "text-gray-400 hover:text-white"
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-indigo-200/85 font-mono">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>{currentTime || "۰۰:۰۰:۰۰"}</span>
          </div>

          <button
            onClick={() => {
              setIsPhysicsPaused(!isPhysicsPaused);
              playGlassChime(1.5);
            }}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl border transition active:scale-95 text-xs font-bold ${
              isPhysicsPaused 
                ? "bg-sky-500/15 border-sky-500/30 text-sky-300 shadow-md shadow-sky-500/10" 
                : "bg-white/5 border-white/10 hover:bg-white/10 text-gray-300"
            }`}
            title={isPhysicsPaused ? "آزاد کردن جریان کیهانی" : "منجمد کردن جریان کیهانی (انجماد مطلق)"}
          >
            {isPhysicsPaused ? (
              <>
                <Play className="w-3.5 h-3.5 animate-pulse text-sky-400" />
                <span className="hidden sm:inline">جریان کائنات</span>
              </>
            ) : (
              <>
                <Snowflake className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">انجماد کیهانی</span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setIsMagnetOn(!isMagnetOn);
              playGlassChime(1.3);
            }}
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl border transition active:scale-95 text-xs font-bold ${
              isMagnetOn 
                ? "bg-purple-500/15 border-purple-500/30 text-purple-300" 
                : "bg-white/5 border-white/10 hover:bg-white/10 text-gray-400"
            }`}
            title={isMagnetOn ? "خاموش کردن مغناطیس نشانگر" : "فعال کردن جذب ذرات روی نشانگر ماوس"}
          >
            <Magnet className={`w-3.5 h-3.5 ${isMagnetOn ? "text-purple-400" : "text-gray-400"}`} />
            <span className="hidden sm:inline">مغناطیس</span>
          </button>

          <button
            onClick={() => setIsSoundOn(!isSoundOn)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition active:scale-95 text-indigo-200"
            title={isSoundOn ? "خاموش کردن صدای چنگ کیهانی" : "روشن کردن صدای چنگ کیهانی"}
          >
            {isSoundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-gray-400" />}
          </button>
        </div>
      </header>

      {/* 2. Floating sandbox (Render container) */}
      <div 
        id="interactive_sandbox" 
        className="flex-1 w-full relative z-10 pointer-events-none"
      >
        {/* Render cards utilizing highly performant absolute placement with transform update */}
        {thoughts.map((item) => {
          const isHovered = item.id === hoveredId;
          const isCurrentlyDragged = item.id === draggedId;
          const fsClass = getFontSizeClass(item.fontSize || "base");

          // Initial positions fallback during render setup
          const initX = positionsRef.current[item.id]?.x ?? item.x ?? 100;
          const initY = positionsRef.current[item.id]?.y ?? item.y ?? 150;
          const initRot = positionsRef.current[item.id]?.rotation ?? item.rotation ?? 0;

          return (
            <div
              key={item.id}
              id={`card-${item.id}`}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              onPointerDown={(e) => handlePointerDown(item.id, e)}
              onPointerMove={(e) => handlePointerMove(item.id, e)}
              onPointerUp={(e) => handlePointerUp(item.id, e)}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                transform: `translate3d(${initX}px, ${initY}px, 0px) rotate(${initRot}deg)`,
                borderColor: isCurrentlyDragged 
                  ? `${item.color}` 
                  : isHovered 
                  ? `${item.color}bb` 
                  : "rgba(255, 255, 255, 0.08)",
                boxShadow: isCurrentlyDragged
                  ? `0 24px 50px ${item.color}55, inset 0 0 16px ${item.color}25`
                  : isHovered 
                  ? `0 12px 35px ${item.color}35, inset 0 0 14px ${item.color}15` 
                  : `0 8px 30px rgba(0,0,0,0.65)`,
                touchAction: "none", // Prevent scroll interference on mobile viewports
                zIndex: isCurrentlyDragged ? 200 : isHovered ? 50 : 10,
              }}
              className="pointer-events-auto cursor-grab active:cursor-grabbing p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-black/75 backdrop-blur-md border hover:bg-black/90 transition-colors duration-300 group w-[170px] sm:w-[250px] min-h-[110px] sm:min-h-[140px] select-none"
            >
              <div className="flex items-center justify-between gap-1 mb-1.5 sm:mb-2.5 pb-1.5 sm:pb-2 border-b border-white/5">
                <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                  <span 
                    className="w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full block animate-pulse shrink-0" 
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[8px] sm:text-[9px] text-gray-400 font-bold uppercase tracking-wider truncate">
                    {getFontSizeFriendlyName(item.fontSize || "base")}
                  </span>
                </div>
                
                {/* Scale buttons and shatter button */}
                <div className="flex items-center gap-0.5 sm:gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    onClick={(e) => changeCardFontSize(item.id, "increase", e)}
                    className="p-1 rounded bg-white/5 hover:bg-indigo-500/20 text-indigo-300 text-[9px] sm:text-[10px] font-bold"
                    title="بزرگ کردن متن"
                  >
                    A+
                  </button>
                  <button
                    onClick={(e) => changeCardFontSize(item.id, "decrease", e)}
                    className="p-1 rounded bg-white/5 hover:bg-indigo-500/20 text-indigo-300 text-[9px] sm:text-[10px] font-bold"
                    title="کوچک کردن متن"
                  >
                    A-
                  </button>
                  
                  <button
                    onClick={(e) => handleIndividualShatter(item.id, e)}
                    className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/30 text-rose-400"
                    title="معدوم‌سازی در کیهان"
                  >
                    <Wind className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
                  </button>
                </div>
              </div>

              <p className={`${fsClass} text-slate-100 leading-relaxed font-semibold break-words`}>
                {item.text}
              </p>

              <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between text-[7px] sm:text-[8px] text-gray-500">
                <span>{item.timestamp}</span>
                <span className="text-[8px] sm:text-[9px] opacity-0 group-hover:opacity-100 font-bold text-indigo-300 transition-opacity duration-150">برای ویرایش</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Creation Drawer bar controller */}
      <div id="stellar_trigger_box" className="fixed bottom-6 right-6 z-30 flex flex-col items-end gap-3 pointer-events-none">
        <AnimatePresence>
          {isCreatorOpen && (
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.95 }}
              className="w-[calc(100vw-3rem)] sm:w-[450px] cosmic-card p-6 rounded-3xl shadow-2xl relative block pointer-events-auto border-t-2 border-indigo-500 mb-2 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-indigo-400" />
                  <h3 className="font-extrabold text-white text-sm">نوشتن ایده یا گزاره جدید</h3>
                </div>
                <button
                  onClick={() => setIsCreatorOpen(false)}
                  className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative mb-4">
                <textarea
                  value={thoughtText}
                  onChange={(e) => setThoughtText(e.target.value)}
                  placeholder="ایده فکری خود را یادداشت کنید و دکمه آزادسازی را فشار دهید تا شناور شود..."
                  className="w-full h-32 p-4 rounded-xl bg-black/45 border border-white/10 text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500/80 focus:border-indigo-500 transition leading-relaxed resize-none pl-12"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      addFloatingThought();
                    }
                  }}
                />

                <button
                  type="button"
                  onClick={startVoiceDictation}
                  className={`absolute left-3 bottom-3 p-2.5 rounded-full border transition duration-300 active:scale-95 ${
                    isListening
                      ? "bg-rose-500/20 border-rose-500 text-rose-400 animate-pulse"
                      : "bg-white/5 border-white/10 hover:bg-white/10 text-indigo-300"
                  }`}
                  title="زمزمه ایده با تایپ صوتی"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 mb-5">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block mb-1.5">اندازه پیش‌فرض قلم:</span>
                  <div className="flex gap-1 bg-white/[0.02] p-1 rounded-xl border border-white/5">
                    {[
                      { id: "sm", label: "کوچک" },
                      { id: "base", label: "متوسط" },
                      { id: "lg", label: "بزرگ" },
                      { id: "xl", label: "بسیار بزرگ" },
                      { id: "2xl", label: "پوستر" }
                    ].map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => {
                          setSelectedFontSize(sz.id as any);
                          playGlassChime(1.5);
                        }}
                        className={`flex-1 py-1.5 px-1 text-[10px] font-bold rounded-lg transition-all ${
                          selectedFontSize === sz.id 
                            ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/20" 
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 font-bold block mb-1.5">دسته‌بندی یا رنگ ایده:</span>
                  <div className="flex gap-2">
                    {[
                      { color: "#a78bfa", label: "بنفش" },
                      { color: "#34d399", label: "سبز" },
                      { color: "#fb923c", label: "نارنجی" },
                      { color: "#38bdf8", label: "آبی" },
                      { color: "#f87171", label: "سرخ" }
                    ].map((c) => (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => {
                          setSelectedColor(c.color);
                          playGlassChime(1.2);
                        }}
                        className={`w-7 h-7 rounded-full border-2 transition-transform duration-200 ${
                          selectedColor === c.color ? "scale-110 border-white" : "border-transparent opacity-65 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c.color }}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={addFloatingThought}
                  disabled={!thoughtText.trim()}
                  className={`w-full py-3.5 px-4 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2.5 transition duration-200 active:scale-95 ${
                    thoughtText.trim()
                      ? "bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white hover:opacity-95 shadow-lg shadow-indigo-500/10 cursor-pointer"
                      : "bg-white/5 text-gray-600 cursor-not-allowed"
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-amber-200" />
                  <span>ایجاد و روانه‌سازی در کیهان شناور</span>
                </button>
              </div>

              {isListening && (
                <div className="mt-3 p-2 rounded-lg bg-sky-500/10 border border-sky-500/20 text-[10px] text-sky-200 text-center animate-pulse">
                  در حال دریافت صوت شما... شمرده صحبت کنید.
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setIsCreatorOpen(!isCreatorOpen)}
          className="pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 border border-white/10 hover:shadow-lg hover:shadow-purple-500/20 transition-all duration-300 hover:scale-105 active:scale-95 shadow-2xl text-white mr-auto"
          title="افزودن ایده بارانی جدید"
        >
          <motion.div
            animate={{ rotate: isCreatorOpen ? 45 : 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 15 }}
          >
            <Plus className="w-7 h-7" />
          </motion.div>
        </button>
      </div>

      {/* 4. Detailed Pure Edit Panel */}
      <AnimatePresence>
        {selectedThought && (
          <div className="fixed inset-0 z-40 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="w-full max-w-md cosmic-card p-6 md:p-8 rounded-3xl relative border-t-4"
              style={{ borderColor: selectedThought.color }}
            >
              <button
                onClick={() => setSelectedThought(null)}
                className="absolute top-4 left-4 p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 mb-4 border-b border-white/5 pb-3">
                <span className="w-2.5 h-2.5 rounded-full block" style={{ backgroundColor: selectedThought.color }} />
                <span className="text-[10px] font-mono tracking-wider font-bold text-indigo-400 uppercase">
                  کارت تعاملی بارش فکری • قابلیت ویرایش
                </span>
              </div>

              <div className="space-y-4 mb-6">
                <div>
                  <span className="text-[10px] text-gray-400 block mb-1.5 font-bold">متن ایده:</span>
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full h-36 p-4 rounded-xl bg-black/40 border border-white/10 text-white text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 block mb-1.5 font-bold">اندازه نمایش قلم:</span>
                  <div className="flex gap-1 bg-white/[0.02] p-1 rounded-xl border border-white/5">
                    {[
                      { id: "sm", label: "کوچک" },
                      { id: "base", label: "متوسط" },
                      { id: "lg", label: "بزرگ" },
                      { id: "xl", label: "خیلی بزرگ" },
                      { id: "2xl", label: "فوق‌العاده" }
                    ].map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => {
                          setSelectedFontSize(sz.id as any);
                          playGlassChime(1.5);
                        }}
                        className={`flex-1 py-1 px-1 text-[10px] font-bold rounded transition-all ${
                          selectedFontSize === sz.id 
                            ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/20" 
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                <button
                  onClick={(e) => {
                    handleIndividualShatter(selectedThought.id, e);
                  }}
                  className="py-2.5 px-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold hover:bg-rose-500/20 transition active:scale-95 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>متلاشی کردن و رهاسازی</span>
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedThought(null)}
                    className="py-2 px-3 rounded-lg text-xs text-gray-400 hover:text-white transition"
                  >
                    انصراف
                  </button>
                  <button
                    onClick={updateThoughtContent}
                    className="py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition active:scale-95"
                  >
                    ذخیره و شناور‌سازی
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Complete erase option */}
      {thoughts.length > 0 && (
        <div className="absolute bottom-6 left-6 z-20 pointer-events-auto">
          <button
            onClick={() => {
              if (confirm("آیا آماده‌اید تمام کارت‌های بارش فکری را متلاشی کرده و صفحه را کاملاً تطهیر کنید؟")) {
                setThoughts([]);
                localStorage.setItem("raha_stellar_thoughts", "[]");
                playShatterSound();
              }
            }}
            className="flex items-center gap-2 py-2 px-3.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs text-rose-300 font-bold transition duration-200 active:scale-95"
            title="شستشوی کامل فضا به خلأ تام"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>پاکسازی کامل صفحه ({thoughts.length})</span>
          </button>
        </div>
      )}

      {/* 6. Pure footer */}
      <footer id="raha_footer" className="relative z-10 w-full py-4 mt-auto border-t border-white/5 bg-black/40 text-center text-[10px] text-gray-500 select-none">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            فضای بارش فکری و رهاسازی ایده‌های ذهنی • بدون سانسور بنویسید و طبقه‌بندی کنید
          </p>
          <div className="flex gap-4 font-mono text-[9px]">
            <span className="text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">GPU ACCELERATED COSMIC DRIFT</span>
            <span className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">LOCAL OFFLINE PRIVACY</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
