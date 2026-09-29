"use client";

import { useState } from "react";
import { Car, Check, X, ShieldAlert, Navigation } from "lucide-react";
import { calculateFare } from "@/lib/pricing";

export default function DriverDashboard() {
  const [activeRequest, setActiveRequest] = useState({
    id: "req_9921",
    riderName: "Alex K.",
    pickup: "Aba Road, Port Harcourt",
    destination: "GRA Phase 2, Port Harcourt",
    distanceKm: 8.5,
    estimatedMinutes: 22,
  });

  const [rideStatus, setRideStatus] = useState("idle"); // "idle" | "accepted" | "rejected"

  const fareInfo = calculateFare(
    activeRequest.distanceKm,
    activeRequest.estimatedMinutes
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 flex flex-col items-center">
      <header className="w-full max-w-md flex items-center justify-between py-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Car className="w-6 h-6 text-emerald-400" />
          <h1 className="text-xl font-bold tracking-tight">Pitakwa Waka Dispatch</h1>
        </div>
        <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-medium">
          Online
        </span>
      </header>

      <main className="w-full max-w-md mt-6 flex-1 flex flex-col gap-4">
        {rideStatus === "idle" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-400 font-medium">New Trip Request</p>
                <h2 className="text-lg font-semibold mt-0.5">{activeRequest.riderName}</h2>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-emerald-400">?{fareInfo.driverPayout.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">Est. Payout</p>
              </div>
            </div>

            <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 text-sm">
              <div className="flex items-start gap-2.5">
                <Navigation className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-400">Pickup</p>
                  <p className="font-medium text-slate-200">{activeRequest.pickup}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Navigation className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-400">Drop-off</p>
                  <p className="font-medium text-slate-200">{activeRequest.destination}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center bg-slate-950/40 p-3 rounded-xl border border-slate-800/50 text-xs">
              <div>
                <p className="text-slate-400">Distance</p>
                <p className="font-semibold text-slate-200 mt-0.5">{activeRequest.distanceKm} km</p>
              </div>
              <div>
                <p className="text-slate-400">Est. Duration</p>
                <p className="font-semibold text-slate-200 mt-0.5">{activeRequest.estimatedMinutes} mins</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                onClick={() => setRideStatus("rejected")}
                className="py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl font-semibold flex items-center justify-center gap-2 transition"
              >
                <X className="w-4 h-4" /> Decline
              </button>
              <button
                onClick={() => setRideStatus("accepted")}
                className="py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
              >
                <Check className="w-4 h-4" /> Accept Trip
              </button>
            </div>
          </div>
        )}

        {rideStatus === "accepted" && (
          <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
              <Navigation className="w-6 h-6 animate-pulse" />
            </div>
            <h2 className="text-lg font-bold text-slate-100">En Route to Pickup</h2>
            <p className="text-sm text-slate-400">{activeRequest.pickup}</p>
            <button
              onClick={() => setRideStatus("idle")}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-sm font-medium transition"
            >
              Complete Trip (Demo Reset)
            </button>
          </div>
        )}

        {rideStatus === "rejected" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-slate-800 text-slate-400 rounded-full flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-200">Trip Declined</h2>
            <p className="text-xs text-slate-400">Searching for new ride dispatches nearby...</p>
            <button
              onClick={() => setRideStatus("idle")}
              className="w-full py-2.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-xl text-sm font-medium transition"
            >
              Reset Dispatch Feed
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
