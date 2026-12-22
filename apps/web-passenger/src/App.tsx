import { lazy, Suspense, useState } from "react";
import { Box, Eye, Grid2X2, Moon, RotateCcw, Sun, Upload } from "lucide-react";
import { SeatLayoutTemplateSchema, type SeatLayoutTemplateDto } from "@bus360/contracts";
import { validateSeatLayoutTemplate } from "@bus360/seat-engine";
import { useSeatStore } from "./store/useSeatStore";
import { SeatMap2D } from "./components/SeatMap2D";
import { WebGLErrorBoundary } from "./components/WebGLErrorBoundary";

const BusCabin3D = lazy(() =>
  import("./components/BusCabin3D").then((m) => ({ default: m.BusCabin3D })),
);

/**
 * Abstract geometric harness ONLY to test the 3D/2D engine before Star Line Special Limited
 * supplies verified bus seat layouts and interior dimensions.
 */
function buildGenericTestHarnessLayout(): SeatLayoutTemplateDto {
  const rows = 4;
  const seats = [];
  for (let r = 0; r < rows; r++) {
    const z = -2.2 + r * 1.15;
    const rowLabel = `T${r + 1}`;
    seats.push(
      {
        seatCode: `${rowLabel}-L1`,
        seatType: "SEATER" as const,
        gridRow: r + 1,
        gridCol: 0,
        posX: -0.78,
        posY: 0,
        posZ: z,
        yawDeg: 0,
        isBookable: true,
        isWindow: true,
        isAisle: false,
      },
      {
        seatCode: `${rowLabel}-R1`,
        seatType: "SEATER" as const,
        gridRow: r + 1,
        gridCol: 2,
        posX: 0.78,
        posY: 0,
        posZ: z,
        yawDeg: 0,
        isBookable: true,
        isWindow: true,
        isAisle: false,
      },
    );
  }
  seats.push({
    seatCode: "DRV",
    seatType: "DRIVER" as const,
    gridRow: 0,
    gridCol: 2,
    posX: 0.75,
    posY: 0,
    posZ: -3.25,
    yawDeg: 0,
    isBookable: false,
    isWindow: true,
    isAisle: false,
  });

  return {
    name: "Generic Engine Test Harness (NOT Operator Layout)",
    version: 1,
    deckCount: 1,
    gridRows: 5,
    gridCols: 3,
    cabinDimensions: {
      widthM: 2.4,
      lengthM: 7.8,
      heightM: 2.05,
      aisleWidthM: 0.75,
      hasRoofCutaway: true,
    },
    decks: [
      {
        deckNumber: 1,
        label: "Schematic Test Deck",
        elevationY: 0,
        widthM: 2.4,
        lengthM: 7.8,
        seats,
      },
    ],
  };
}

export function App() {
  const {
    layout,
    selectedSeatCodes,
    viewMode,
    lightingMode,
    roofCutaway,
    setLayout,
    setViewMode,
    setLightingMode,
    toggleRoofCutaway,
    previewFromSeat,
    resetCamera,
    clearSelection,
  } = useSeatStore();

  const [jsonInput, setJsonInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLoadJson = () => {
    setErrorMsg(null);
    try {
      const parsedJson = JSON.parse(jsonInput);
      const schemaResult = SeatLayoutTemplateSchema.safeParse(parsedJson);
      if (!schemaResult.success) {
        setErrorMsg("JSON does not match SeatLayoutTemplate schema.");
        return;
      }
      const validation = validateSeatLayoutTemplate(schemaResult.data);
      if (!validation.valid) {
        setErrorMsg(validation.errors.join("; "));
        return;
      }
      setLayout(schemaResult.data);
    } catch {
      setErrorMsg("Invalid JSON syntax.");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            BUS<span className="text-sky-400">360</span>
          </h1>
          <p className="text-xs text-slate-400">See Your Seat. Feel Your Journey.</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("3D")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "3D"
                ? "bg-sky-600 text-white"
                : "border border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Box className="h-3.5 w-3.5" /> 3D View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("2D")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "2D"
                ? "bg-sky-600 text-white"
                : "border border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Grid2X2 className="h-3.5 w-3.5" /> 2D Map
          </button>
          {viewMode === "3D" && layout && (
            <>
              <button
                type="button"
                onClick={toggleRoofCutaway}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                {roofCutaway ? "Show Roof" : "Cutaway"}
              </button>
              <button
                type="button"
                onClick={() => setLightingMode(lightingMode === "DAY" ? "NIGHT" : "DAY")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                {lightingMode === "DAY" ? (
                  <>
                    <Moon className="h-3.5 w-3.5" /> Night
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" /> Day
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetCamera}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </>
          )}
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[1fr_320px]">
        <section className="flex min-h-[460px] flex-col gap-3">
          {!layout ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-8 text-center">
              <Upload className="mb-3 h-8 w-8 text-sky-400" />
              <h2 className="text-lg font-semibold text-white">
                No Verified Operator Seat Layout Loaded
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                BUS360 does not assume Star Line Special Limited seat configurations. Paste a
                verified <code className="text-sky-300">SeatLayoutTemplate</code> JSON from
                discovery, or load the labeled abstract test harness to verify the 3D/2D engine.
              </p>
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder="Paste SeatLayoutTemplate JSON here..."
                className="mt-4 h-28 w-full max-w-lg rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
              />
              {errorMsg && <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>}
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadJson}
                  disabled={!jsonInput.trim()}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-40"
                >
                  Validate & Load JSON
                </button>
                <button
                  type="button"
                  onClick={() => setLayout(buildGenericTestHarnessLayout())}
                  className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  Load Generic Test Harness
                </button>
              </div>
            </div>
          ) : viewMode === "3D" ? (
            <WebGLErrorBoundary fallback={<SeatMap2D layout={layout} />}>
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-sm text-slate-400">
                    Loading 3D cabin renderer...
                  </div>
                }
              >
                <div className="h-[520px] w-full">
                  <BusCabin3D layout={layout} />
                </div>
              </Suspense>
            </WebGLErrorBoundary>
          ) : (
            <SeatMap2D layout={layout} />
          )}
        </section>

        <aside className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Selection Summary</h2>
            <p className="mt-1 text-xs text-slate-400">
              {layout ? layout.name : "Awaiting SeatLayoutTemplate"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedSeatCodes.length === 0 ? (
              <span className="text-xs text-slate-500">Click any available seat to select.</span>
            ) : (
              selectedSeatCodes.map((code) => (
                <div
                  key={code}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-200"
                >
                  {code}
                  <button
                    type="button"
                    onClick={() => previewFromSeat(code)}
                    title={`Preview POV from ${code}`}
                    className="text-sky-300 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-auto space-y-2 border-t border-slate-800 pt-4">
            {selectedSeatCodes.length > 0 && (
              <button
                type="button"
                onClick={clearSelection}
                className="w-full rounded-lg border border-slate-700 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Clear Selection
              </button>
            )}
            {layout && (
              <button
                type="button"
                onClick={() => setLayout(null)}
                className="w-full rounded-lg border border-slate-700 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800"
              >
                Unload Layout
              </button>
            )}
            <p className="text-[11px] leading-relaxed text-slate-500">
              Booking lock & SSLCommerz checkout connect in Phases 2–3 once verified operator
              routes, fares, and sandbox credentials are configured.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
