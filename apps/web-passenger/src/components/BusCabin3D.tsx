import { useRef, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { SeatLayoutTemplateDto, TemplateSeatDto } from "@bus360/contracts";
import * as THREE from "three";
import { useSeatStore } from "../store/useSeatStore";

const SEAT_COLORS = {
  AVAILABLE: "#22c55e",
  SELECTED: "#3b82f6",
  HOVERED: "#38bdf8",
  LOCKED_BY_OTHER: "#f59e0b",
  BOOKED: "#64748b",
  COUNTER_ONLY: "#a855f7",
  VIP_HOLD: "#eab308",
  BLOCKED: "#334155",
} as const;

function SeatMesh({ seat }: { seat: TemplateSeatDto }) {
  const selectedSeatCodes = useSeatStore((s) => s.selectedSeatCodes);
  const hoveredSeatCode = useSeatStore((s) => s.hoveredSeatCode);
  const toggleSeat = useSeatStore((s) => s.toggleSeat);
  const setHoveredSeat = useSeatStore((s) => s.setHoveredSeat);
  const statusOverride = useSeatStore((s) => s.seatStatusOverrides[seat.seatCode]);

  if (!seat.isBookable && seat.seatType !== "DRIVER") {
    return null;
  }

  const isSelected = selectedSeatCodes.includes(seat.seatCode);
  const isHovered = hoveredSeatCode === seat.seatCode;
  const isDriver = seat.seatType === "DRIVER";
  const color = isDriver
    ? "#0f172a"
    : isSelected
      ? SEAT_COLORS.SELECTED
      : isHovered
        ? SEAT_COLORS.HOVERED
        : SEAT_COLORS[statusOverride ?? "AVAILABLE"];

  const yawRad = (seat.yawDeg * Math.PI) / 180;

  return (
    <group
      position={[seat.posX, seat.posY, seat.posZ]}
      rotation={[0, yawRad, 0]}
      onClick={(e) => {
        if (isDriver) return;
        e.stopPropagation();
        toggleSeat(seat.seatCode);
      }}
      onPointerOver={(e) => {
        if (isDriver) return;
        e.stopPropagation();
        setHoveredSeat(seat.seatCode);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHoveredSeat(null);
        document.body.style.cursor = "default";
      }}
    >
      {/* Seat cushion */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.48, 0.12, seat.seatType === "SLEEPER" ? 1.55 : 0.48]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.1} />
      </mesh>
      {/* Backrest (for seater or driver) */}
      {seat.seatType !== "SLEEPER" && (
        <mesh position={[0, 0.78, 0.2]} castShadow>
          <boxGeometry args={[0.46, 0.62, 0.1]} />
          <meshStandardMaterial color={color} roughness={0.5} metalness={0.08} />
        </mesh>
      )}
      {/* Base pedestal */}
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[0.18, 0.36, 0.18]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
    </group>
  );
}

function CabinShell({ layout }: { layout: SeatLayoutTemplateDto }) {
  const roofCutaway = useSeatStore((s) => s.roofCutaway);
  const lightingMode = useSeatStore((s) => s.lightingMode);
  const { widthM, lengthM, heightM } = layout.cabinDimensions;
  const wallColor = lightingMode === "DAY" ? "#e2e8f0" : "#1e293b";
  const floorColor = lightingMode === "DAY" ? "#475569" : "#0f172a";

  return (
    <group>
      {/* Cabin floor */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[widthM, 0.04, lengthM]} />
        <meshStandardMaterial color={floorColor} roughness={0.85} />
      </mesh>

      {/* Left wall */}
      <mesh position={[-widthM / 2, heightM / 2, 0]}>
        <boxGeometry args={[0.06, heightM, lengthM]} />
        <meshStandardMaterial
          color={wallColor}
          transparent={roofCutaway}
          opacity={roofCutaway ? 0.25 : 0.92}
        />
      </mesh>

      {/* Right wall */}
      <mesh position={[widthM / 2, heightM / 2, 0]}>
        <boxGeometry args={[0.06, heightM, lengthM]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.4} />
      </mesh>

      {/* Front windshield plane */}
      <mesh position={[0, heightM * 0.55, -lengthM / 2]}>
        <boxGeometry args={[widthM, heightM * 0.72, 0.05]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.18} roughness={0.1} />
      </mesh>

      {/* Roof (hidden when cutaway enabled) */}
      {!roofCutaway && (
        <mesh position={[0, heightM, 0]}>
          <boxGeometry args={[widthM, 0.08, lengthM]} />
          <meshStandardMaterial color={wallColor} roughness={0.7} />
        </mesh>
      )}
    </group>
  );
}

function CameraRig({ layout }: { layout: SeatLayoutTemplateDto }) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const cameraMode = useSeatStore((s) => s.cameraMode);
  const activePovSeatCode = useSeatStore((s) => s.activePovSeatCode);
  const targetPos = useRef(new THREE.Vector3(6.5, 5.2, 8.5));
  const targetLook = useRef(new THREE.Vector3(0, 0.5, 0));

  useEffect(() => {
    if (cameraMode === "SEAT_POV" && activePovSeatCode) {
      const seat = layout.decks.flatMap((d) => d.seats).find((s) => s.seatCode === activePovSeatCode);
      if (seat) {
        targetPos.current.set(seat.posX, seat.posY + 1.15, seat.posZ + 0.05);
        targetLook.current.set(seat.posX * 0.4, seat.posY + 1.0, seat.posZ - 4.0);
        return;
      }
    }
    targetPos.current.set(
      layout.cabinDimensions.widthM * 2.2,
      layout.cabinDimensions.heightM * 2.4,
      layout.cabinDimensions.lengthM * 0.72,
    );
    targetLook.current.set(0, 0.5, 0);
  }, [cameraMode, activePovSeatCode, layout]);

  useFrame((_, delta) => {
    const step = Math.min(delta * 5, 1);
    camera.position.lerp(targetPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, step);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.49}
      minDistance={0.5}
      maxDistance={24}
    />
  );
}

/**
 * Modular, data-driven 3D Cabin Viewer powered by React Three Fiber.
 * Uses DPR clamping [1, 1.5] for thermal/memory safety on budget Android devices.
 */
export function BusCabin3D({ layout }: { layout: SeatLayoutTemplateDto }) {
  const lightingMode = useSeatStore((s) => s.lightingMode);

  return (
    <div className="h-full w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 46, position: [6.5, 5.2, 8.5], near: 0.1, far: 100 }}
      >
        <color attach="background" args={[lightingMode === "DAY" ? "#0f172a" : "#020617"]} />
        <ambientLight intensity={lightingMode === "DAY" ? 0.75 : 0.25} />
        <directionalLight
          position={[8, 12, 6]}
          intensity={lightingMode === "DAY" ? 1.2 : 0.35}
          color={lightingMode === "DAY" ? "#ffffff" : "#93c5fd"}
        />
        {lightingMode === "NIGHT" && (
          <pointLight position={[0, 1.9, 0]} intensity={1.8} distance={10} color="#fde68a" />
        )}

        <CabinShell layout={layout} />

        {layout.decks.flatMap((deck) =>
          deck.seats.map((seat) => (
            <SeatMesh key={`${deck.deckNumber}-${seat.seatCode}`} seat={seat} />
          )),
        )}

        <CameraRig layout={layout} />
      </Canvas>
    </div>
  );
}
