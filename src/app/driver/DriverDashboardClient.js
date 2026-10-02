"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Car,
  Check,
  LoaderCircle,
  MapPin,
  Navigation,
  Power,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

function money(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  return `₦${amount.toLocaleString("en-NG", {
    maximumFractionDigits: 0,
  })}`;
}

function statusLabel(status) {
  const labels = {
    PENDING: "New Trip Request",
    SEARCHING: "Searching for Driver",
    DRIVER_ASSIGNED: "Trip Accepted",
    DRIVER_ARRIVING: "En Route to Pickup",
    DRIVER_ARRIVED: "Arrived at Pickup",
    IN_PROGRESS: "Trip in Progress",
    COMPLETED: "Trip Completed",
    CANCELLED: "Trip Cancelled",
  };

  return labels[status] || status;
}

export default function DriverDashboard() {
  const [trip, setTrip] = useState(null);
  const [availability, setAvailability] =
    useState("OFFLINE");
  const [mode, setMode] = useState("loading");
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const loadDispatch = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(
        "/api/driver/trips",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Unable to load driver dispatch."
        );
      }

      setTrip(data.trip || null);
      setAvailability(
        data.availability || "OFFLINE"
      );
      setMode(data.mode || "waiting");
    } catch (loadError) {
      console.error(
        "DRIVER_DISPATCH_LOAD_ERROR",
        loadError
      );

      setError(
        loadError.message ||
          "Unable to load driver dispatch."
      );

      setMode("error");
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void loadDispatch();
    }, 0);

    const timer = window.setInterval(() => {
      void loadDispatch();
    }, 10000);

    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadDispatch]);

  async function performAction(action) {
    if (busyAction) {
      return;
    }

    try {
      setBusyAction(action);
      setError("");

      const response = await fetch(
        "/api/driver/trips",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action,
            tripId: trip?.id || null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Unable to update driver trip."
        );
      }

      await loadDispatch();
    } catch (actionError) {
      console.error(
        "DRIVER_DISPATCH_ACTION_ERROR",
        actionError
      );

      setError(
        actionError.message ||
          "Unable to update driver trip."
      );
    } finally {
      setBusyAction("");
    }
  }

  const isOffline = availability === "OFFLINE";
  const hasTrip = Boolean(trip);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 flex flex-col items-center">
      <header className="w-full max-w-md flex items-center justify-between py-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Car className="w-6 h-6 text-emerald-400" />
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Pitakwa Waka Dispatch
            </h1>
            <p className="text-[10px] text-slate-500">
              Live driver operations
            </p>
          </div>
        </div>

        <span
          className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
            availability === "BUSY"
              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
              : availability === "ONLINE"
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-slate-800 text-slate-400 border-slate-700"
          }`}
        >
          {availability}
        </span>
      </header>

      <main className="w-full max-w-md mt-6 flex-1 flex flex-col gap-4">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
          >
            {error}
          </div>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              performAction(
                isOffline
                  ? "go-online"
                  : "go-offline"
              )
            }
            disabled={
              Boolean(busyAction) ||
              availability === "BUSY"
            }
            className="flex-1 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <Power className="w-4 h-4" />
            {isOffline
              ? "Go Online"
              : availability === "BUSY"
                ? "Trip Active"
                : "Go Offline"}
          </button>

          <button
            type="button"
            onClick={loadDispatch}
            disabled={Boolean(busyAction)}
            className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-50 rounded-xl transition"
            aria-label="Refresh dispatch"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {mode === "loading" ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
            <LoaderCircle className="w-7 h-7 text-emerald-400 animate-spin mx-auto" />
            <p className="text-xs text-slate-400 mt-3">
              Loading dispatch...
            </p>
          </div>
        ) : null}

        {!hasTrip &&
        mode !== "loading" &&
        isOffline ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
            <Power className="w-8 h-8 text-slate-500 mx-auto" />
            <h2 className="font-semibold">
              Driver Offline
            </h2>
            <p className="text-xs text-slate-400">
              Go online to receive available trip
              requests.
            </p>
          </div>
        ) : null}

        {!hasTrip &&
        mode !== "loading" &&
        !isOffline ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
            <Navigation className="w-8 h-8 text-emerald-400 mx-auto animate-pulse" />
            <h2 className="font-semibold">
              Waiting for Trips
            </h2>
            <p className="text-xs text-slate-400">
              You are online. New rider requests will
              appear automatically.
            </p>
          </div>
        ) : null}

        {hasTrip ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex justify-between items-start gap-4">
              <div>
                <p className="text-xs text-slate-400 font-medium">
                  {statusLabel(trip.status)}
                </p>
                <h2 className="text-lg font-semibold mt-0.5">
                  Rider Trip
                </h2>
              </div>

              <div className="text-right">
                <p className="text-xl font-bold text-emerald-400">
                  {money(trip.totalFare)}
                </p>
                <p className="text-[10px] text-slate-400">
                  Trip Fare
                </p>
              </div>
            </div>

            <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 text-sm">
              <div className="flex items-start gap-2.5">
                <Navigation className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-400">
                    Pickup
                  </p>
                  <p className="font-medium text-slate-200">
                    {trip.pickupLocation}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-400">
                    Drop-off
                  </p>
                  <p className="font-medium text-slate-200">
                    {trip.dropoffLocation}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center bg-slate-950/40 p-3 rounded-xl border border-slate-800/50 text-xs">
              <div>
                <p className="text-slate-400">
                  Distance
                </p>
                <p className="font-semibold text-slate-200 mt-0.5">
                  {trip.distanceKm} km
                </p>
              </div>

              <div>
                <p className="text-slate-400">
                  Est. Duration
                </p>
                <p className="font-semibold text-slate-200 mt-0.5">
                  {trip.estimatedMins} mins
                </p>
              </div>
            </div>

            {["PENDING", "SEARCHING"].includes(
              trip.status
            ) ? (
              <button
                type="button"
                onClick={() =>
                  performAction("accept")
                }
                disabled={
                  Boolean(busyAction) ||
                  isOffline
                }
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 rounded-xl font-semibold flex items-center justify-center gap-2 transition"
              >
                <Check className="w-4 h-4" />
                Accept Trip
              </button>
            ) : null}

            {trip.status ===
            "DRIVER_ASSIGNED" ? (
              <button
                type="button"
                onClick={() =>
                  performAction("arriving")
                }
                disabled={Boolean(busyAction)}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl font-semibold transition"
              >
                Start Pickup Navigation
              </button>
            ) : null}

            {trip.status ===
            "DRIVER_ARRIVING" ? (
              <button
                type="button"
                onClick={() =>
                  performAction("arrived")
                }
                disabled={Boolean(busyAction)}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl font-semibold transition"
              >
                Mark Arrived
              </button>
            ) : null}

            {trip.status ===
            "DRIVER_ARRIVED" ? (
              <button
                type="button"
                onClick={() =>
                  performAction("start")
                }
                disabled={Boolean(busyAction)}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl font-semibold transition"
              >
                Start Trip
              </button>
            ) : null}

            {trip.status === "IN_PROGRESS" ? (
              <button
                type="button"
                onClick={() =>
                  performAction("complete")
                }
                disabled={Boolean(busyAction)}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl font-semibold transition"
              >
                Complete Trip
              </button>
            ) : null}

            {busyAction ? (
              <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
                <LoaderCircle className="w-4 h-4 animate-spin" />
                Updating trip...
              </div>
            ) : null}
          </div>
        ) : null}

        {mode === "error" && !trip ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center">
            <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
            <p className="text-xs text-slate-400 mt-3">
              Dispatch service could not be loaded.
            </p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
