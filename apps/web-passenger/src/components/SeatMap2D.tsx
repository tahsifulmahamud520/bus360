import type { SeatLayoutTemplateDto } from "@bus360/contracts";
import { useSeatStore } from "../store/useSeatStore";

/**
 * Accessible, zero-WebGL 2D interactive seat map synchronized with the exact same
 * Zustand selection store and SeatLayoutTemplate JSON as the 3D cabin viewer.
 */
export function SeatMap2D({ layout }: { layout: SeatLayoutTemplateDto }) {
  const selectedSeatCodes = useSeatStore((s) => s.selectedSeatCodes);
  const toggleSeat = useSeatStore((s) => s.toggleSeat);
  const statusOverrides = useSeatStore((s) => s.seatStatusOverrides);

  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
      {layout.decks.map((deck) => {
        const cellMap = new Map(deck.seats.map((seat) => [`${seat.gridRow}:${seat.gridCol}`, seat]));

        return (
          <section key={deck.deckNumber} aria-label={deck.label}>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
              {deck.label}
            </h3>
            <div
              className="inline-grid gap-2 rounded-lg border border-slate-800 bg-slate-950 p-4"
              style={{
                gridTemplateColumns: `repeat(${layout.gridCols}, minmax(3rem, 3.75rem))`,
              }}
            >
              {Array.from({ length: layout.gridRows }).flatMap((_, row) =>
                Array.from({ length: layout.gridCols }).map((__, col) => {
                  const seat = cellMap.get(`${row}:${col}`);
                  if (!seat) {
                    return <div key={`${row}-${col}`} className="h-11 w-12" aria-hidden="true" />;
                  }
                  if (!seat.isBookable) {
                    return (
                      <div
                        key={seat.seatCode}
                        className="flex h-11 items-center justify-center rounded-md border border-dashed border-slate-700 bg-slate-900 text-[10px] font-medium uppercase text-slate-400"
                      >
                        {seat.seatType === "DRIVER" ? "DRV" : seat.seatCode}
                      </div>
                    );
                  }

                  const isSelected = selectedSeatCodes.includes(seat.seatCode);
                  const status = isSelected
                    ? "SELECTED"
                    : (statusOverrides[seat.seatCode] ?? "AVAILABLE");
                  const colorClass =
                    status === "SELECTED"
                      ? "bg-blue-600 text-white border-blue-400"
                      : status === "AVAILABLE"
                        ? "bg-emerald-950/70 text-emerald-200 border-emerald-500/60 hover:bg-emerald-800/70"
                        : "bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed";

                  return (
                    <button
                      key={seat.seatCode}
                      type="button"
                      onClick={() => toggleSeat(seat.seatCode)}
                      aria-pressed={isSelected}
                      aria-label={`Seat ${seat.seatCode}, ${seat.isWindow ? "Window" : "Inner"}, ${status}`}
                      className={`h-11 rounded-md border text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-400 ${colorClass}`}
                    >
                      {seat.seatCode}
                    </button>
                  );
                }),
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
