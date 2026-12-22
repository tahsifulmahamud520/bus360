import { create } from "zustand";
import type { SeatLayoutTemplateDto, SeatVisualStatus } from "@bus360/contracts";

export type CameraMode = "OVERVIEW" | "SEAT_POV";
export type LightingMode = "DAY" | "NIGHT";
export type ViewMode = "3D" | "2D";

interface SeatStoreState {
  layout: SeatLayoutTemplateDto | null;
  selectedSeatCodes: string[];
  hoveredSeatCode: string | null;
  activePovSeatCode: string | null;
  cameraMode: CameraMode;
  lightingMode: LightingMode;
  viewMode: ViewMode;
  roofCutaway: boolean;
  seatStatusOverrides: Record<string, SeatVisualStatus>;
  setLayout: (layout: SeatLayoutTemplateDto | null) => void;
  toggleSeat: (seatCode: string) => void;
  setHoveredSeat: (seatCode: string | null) => void;
  previewFromSeat: (seatCode: string) => void;
  resetCamera: () => void;
  setLightingMode: (mode: LightingMode) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleRoofCutaway: () => void;
  clearSelection: () => void;
}

export const useSeatStore = create<SeatStoreState>((set) => ({
  layout: null,
  selectedSeatCodes: [],
  hoveredSeatCode: null,
  activePovSeatCode: null,
  cameraMode: "OVERVIEW",
  lightingMode: "DAY",
  viewMode: "3D",
  roofCutaway: true,
  seatStatusOverrides: {},
  setLayout: (layout) =>
    set({
      layout,
      selectedSeatCodes: [],
      hoveredSeatCode: null,
      activePovSeatCode: null,
      cameraMode: "OVERVIEW",
    }),
  toggleSeat: (seatCode) =>
    set((state) => {
      const status = state.seatStatusOverrides[seatCode] ?? "AVAILABLE";
      if (status !== "AVAILABLE" && status !== "SELECTED") {
        return state;
      }
      const exists = state.selectedSeatCodes.includes(seatCode);
      return {
        selectedSeatCodes: exists
          ? state.selectedSeatCodes.filter((code) => code !== seatCode)
          : [...state.selectedSeatCodes, seatCode],
      };
    }),
  setHoveredSeat: (seatCode) => set({ hoveredSeatCode: seatCode }),
  previewFromSeat: (seatCode) =>
    set({ activePovSeatCode: seatCode, cameraMode: "SEAT_POV", viewMode: "3D" }),
  resetCamera: () => set({ activePovSeatCode: null, cameraMode: "OVERVIEW" }),
  setLightingMode: (lightingMode) => set({ lightingMode }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleRoofCutaway: () => set((state) => ({ roofCutaway: !state.roofCutaway })),
  clearSelection: () => set({ selectedSeatCodes: [] }),
}));
