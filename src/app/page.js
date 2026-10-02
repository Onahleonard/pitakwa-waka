"use client";

import { useCallback, useEffect, useState } from "react";

const DEFAULT_FORM = {
  pickupLocation: "",
  dropoffLocation: "",
  estimatedMins: 25,
  distanceKm: 12.5,
  totalFare: 4500,
};

const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "CANCELLED",
]);

function formatNaira(value) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}


const RIDER_TRIP_LIFECYCLE = {
  PENDING: {
    label: "Preparing request",
    description: "Your ride request is being prepared.",
    step: 0,
  },
  SEARCHING: {
    label: "Finding your driver",
    description: "Nearby approved drivers can now accept your request.",
    step: 1,
  },
  DRIVER_ASSIGNED: {
    label: "Driver assigned",
    description: "Your driver accepted the trip and is preparing to pick you up.",
    step: 2,
  },
  DRIVER_ARRIVING: {
    label: "Driver on the way",
    description: "Your driver is travelling to your pickup location.",
    step: 3,
  },
  DRIVER_ARRIVED: {
    label: "Driver has arrived",
    description: "Meet your driver at the pickup point.",
    step: 4,
  },
  IN_PROGRESS: {
    label: "Trip in progress",
    description: "You are on your way to the destination.",
    step: 5,
  },
  COMPLETED: {
    label: "Trip completed",
    description: "You have arrived at your destination.",
    step: 6,
  },
  CANCELLED: {
    label: "Trip cancelled",
    description: "This ride request was cancelled.",
    step: -1,
  },
};

const RIDER_PROGRESS_STEPS = [
  "Requested",
  "Matched",
  "Approaching",
  "Arrived",
  "On trip",
  "Completed",
];

function getRiderTripLifecycle(status) {
  return (
    RIDER_TRIP_LIFECYCLE[status] || {
      label: status || "Ride status",
      description: "Your ride status is being updated.",
      step: 0,
    }
  );
}

function RiderLiveTripCard({
  trip,
  onCancel,
  cancelling,
}) {
  if (!trip) {
    return null;
  }

  const lifecycle = getRiderTripLifecycle(
    trip.status
  );

  const canCancel = [
    "PENDING",
    "SEARCHING",
    "DRIVER_ASSIGNED",
    "DRIVER_ARRIVING",
    "DRIVER_ARRIVED",
  ].includes(trip.status);

  return (
    <section
      style={{
        marginTop: 24,
        padding: 20,
        borderRadius: 18,
        border:
          "1px solid rgba(15, 23, 42, 0.12)",
        background: "rgba(255,255,255,0.96)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          alignItems: "flex-start",
          flexWrap: "wrap",
        }}
      >
        <div>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              opacity: 0.6,
            }}
          >
            Live ride
          </p>

          <h2
            style={{
              margin: "6px 0 4px",
              fontSize: 24,
            }}
          >
            {lifecycle.label}
          </h2>

          <p
            style={{
              margin: 0,
              opacity: 0.72,
            }}
          >
            {lifecycle.description}
          </p>
        </div>

        <strong>{trip.status}</strong>
      </div>

      <div
        style={{
          display: "grid",
          gap: 8,
          marginTop: 18,
        }}
      >
        <div>
          <strong>Pickup:</strong>{" "}
          {trip.pickupLocation}
        </div>

        <div>
          <strong>Destination:</strong>{" "}
          {trip.dropoffLocation}
        </div>

        <div>
          <strong>Fare:</strong>{" "}
          {"â‚¦"}
          {Number(
            trip.totalFare || 0
          ).toLocaleString()}
        </div>
      </div>

      {trip.driverId ? (
        <div
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 14,
            background:
              "rgba(15, 23, 42, 0.05)",
          }}
        >
          <strong>
            {trip.driverName || "Your driver"}
          </strong>

          {trip.vehicleModel ? (
            <div style={{ marginTop: 6 }}>
              {trip.vehicleModel}
              {trip.licensePlate
                ? ` Â· ${trip.licensePlate}`
                : ""}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(110px, 1fr))",
          gap: 8,
          marginTop: 18,
        }}
      >
        {RIDER_PROGRESS_STEPS.map(
          (step, index) => {
            const completed =
              lifecycle.step > 0 &&
              index < lifecycle.step;

            return (
              <div
                key={step}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  textAlign: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  background: completed
                    ? "rgba(15, 23, 42, 0.12)"
                    : "rgba(15, 23, 42, 0.04)",
                  opacity: completed
                    ? 1
                    : 0.55,
                }}
              >
                {step}
              </div>
            );
          }
        )}
      </div>

      {canCancel ? (
        <button
          type="button"
          onClick={() => onCancel(trip.id)}
          disabled={cancelling}
          style={{
            marginTop: 18,
            padding: "12px 18px",
            borderRadius: 12,
            cursor: cancelling
              ? "not-allowed"
              : "pointer",
          }}
        >
          {cancelling
            ? "Cancelling..."
            : "Cancel ride"}
        </button>
      ) : null}
    </section>
  );
}
export default function PitakwaWakaBooking() {
  const [user, setUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [activeTrip, setActiveTrip] = useState(null);
  const [tripSyncError, setTripSyncError] =
    useState("");
  const [cancellingTrip, setCancellingTrip] =
    useState(false);
  const [message, setMessage] = useState("");
  const [formData, setFormData] = useState(DEFAULT_FORM);

  const loadSession = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!response.ok) {
        setUser(null);
        return;
      }

      const data = await response.json();

      if (
        !data.user ||
        data.user.role !== "RIDER" ||
        data.user.status !== "ACTIVE"
      ) {
        setUser(null);
        return;
      }

      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setSessionLoading(false);
    }
  }, []);

  const loadTrips = useCallback(async () => {
    try {
      const response = await fetch("/api/trips", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      const current = data.activeTrip || null;

      setActiveTrip(current);

      if (current) {
        setStep(4);
      }
    } catch (error) {
      console.error("Unable to load rider trips:", error);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void loadSession();
    }, 0);

    return () => {
      window.clearTimeout(initialLoad);
    };
  }, [loadSession]);

  async function refreshRiderTrip() {
    try {
      const response = await fetch(
        "/api/trips",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        setActiveTrip(null);
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to refresh your live ride."
        );
      }

      const data = await response.json();

      setActiveTrip(
        data.activeTrip || null
      );
      setTripSyncError("");
    } catch (error) {
      setTripSyncError(
        error?.message ||
          "Unable to refresh your live ride."
      );
    }
  }

  async function cancelRiderTrip(tripId) {
    if (!tripId || cancellingTrip) {
      return;
    }

    setCancellingTrip(true);
    setTripSyncError("");

    try {
      const response = await fetch(
        "/api/trips",
        {
          method: "PATCH",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            tripId,
            action: "cancel",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Unable to cancel this ride."
        );
      }

      await refreshRiderTrip();
    } catch (error) {
      setTripSyncError(
        error?.message ||
          "Unable to cancel this ride."
      );
    } finally {
      setCancellingTrip(false);
    }
  }

  useEffect(() => {
    let disposed = false;

    async function sync() {
      if (disposed) {
        return;
      }

      await refreshRiderTrip();
    }

    sync();

    const interval =
      window.setInterval(sync, 3000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    const initialLoad = window.setTimeout(() => {
      void loadTrips();
    }, 0);

    return () => {
      window.clearTimeout(initialLoad);
    };
  }, [user, loadTrips]);

  useEffect(() => {
    if (!activeTrip || TERMINAL_STATUSES.has(activeTrip.status)) {
      return;
    }

    const tripId = activeTrip.id;

    const interval = window.setInterval(async () => {
      try {
        const response = await fetch(
          `/api/trips?id=${encodeURIComponent(tripId)}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        if (data.trip) {
          setActiveTrip(data.trip);
        }
      } catch (error) {
        console.error("Trip refresh failed:", error);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [activeTrip]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleBooking() {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.trip) {
          setActiveTrip(data.trip);
          setStep(4);
        }

        setMessage(data.error || "Unable to book ride.");
        return;
      }

      setActiveTrip(data.trip);
      setStep(4);
      setMessage("");
    } catch {
      setMessage("Unable to reach the booking service.");
    } finally {
      setLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-400">
          Loading Pitakwa Waka...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Pitakwa Waka
          </p>

          <h1 className="mt-3 text-2xl font-bold">
            Rider authentication required
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            Ride booking is now connected to verified rider
            accounts. Sign in or create a rider account before
            requesting a trip.
          </p>

          <p className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs leading-5 text-slate-400">
            The rider authentication interface will be connected
            to the existing authentication API in the next
            experience layer. Anonymous ride creation is disabled.
          </p>
        </section>
      </main>
    );
  }


  async function cancelTrip() {
    if (!activeTrip?.id) {
      return;
    }

    const confirmed = window.confirm(
      "Cancel this trip request?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");

      const response = await fetch(
        "/api/trips",
        {
          method: "PATCH",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            tripId: activeTrip.id,
            action: "cancel",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Unable to cancel trip."
        );
      }

      setActiveTrip(null);

      if (
        typeof loadTrips === "function"
      ) {
        await loadTrips();
      }
    } catch (error) {
      setError(
        error.message ||
          "Unable to cancel trip."
      );
    }
  }
return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-6 rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                Pitakwa Waka
              </p>

              <h1 className="mt-2 text-2xl font-bold">
                Welcome, {user.firstName}
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Secure rider booking and live trip status.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Account
              </p>
              <p className="text-xs font-semibold text-emerald-400">
                {user.role} Ã‚Â· {user.status}
              </p>
            </div>
          </div>
        </header>

        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
          <div className="mb-8 flex items-center justify-center gap-3">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className="flex items-center gap-3"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                    step === number
                      ? "bg-emerald-500 text-slate-950"
                      : step > number
                        ? "bg-emerald-900 text-emerald-300"
                        : "bg-slate-800 text-slate-500"
                  }`}
                >
                  {step > number ? "Ã¢Å“â€œ" : number}
                </span>

                {number < 3 && (
                  <span className="h-px w-10 bg-slate-700" />
                )}
              </div>
            ))}
          </div>

          {message && (
            <div className="mb-5 rounded-xl border border-amber-800/50 bg-amber-950/30 p-3 text-xs text-amber-200">
              {message}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">
                  Where are you heading?
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enter your pickup point and destination.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">
                  Pickup location
                </label>

                <input
                  type="text"
                  name="pickupLocation"
                  value={formData.pickupLocation}
                  onChange={handleChange}
                  maxLength={250}
                  placeholder="e.g. GRA Phase 2, Port Harcourt"
                  className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none transition focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">
                  Destination
                </label>

                <input
                  type="text"
                  name="dropoffLocation"
                  value={formData.dropoffLocation}
                  onChange={handleChange}
                  maxLength={250}
                  placeholder="e.g. Port Harcourt Mall"
                  className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none transition focus:border-emerald-500"
                />
              </div>

              <button
                type="button"
                disabled={
                  !formData.pickupLocation.trim() ||
                  !formData.dropoffLocation.trim()
                }
                onClick={() => setStep(2)}
                className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Continue to ride options
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">
                  Select ride comfort
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Choose the service level for this trip.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    setFormData((current) => ({
                      ...current,
                      totalFare: 4500,
                    }))
                  }
                  className={`rounded-2xl border p-5 text-left transition ${
                    Number(formData.totalFare) === 4500
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-slate-700 bg-slate-950"
                  }`}
                >
                  <p className="font-bold">
                    Executive Standard
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Comfort & speed
                  </p>
                  <p className="mt-4 text-lg font-bold text-emerald-400">
                    {formatNaira(4500)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFormData((current) => ({
                      ...current,
                      totalFare: 7500,
                    }))
                  }
                  className={`rounded-2xl border p-5 text-left transition ${
                    Number(formData.totalFare) === 7500
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-slate-700 bg-slate-950"
                  }`}
                >
                  <p className="font-bold">
                    VIP Premium
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Maximum comfort & premium service
                  </p>
                  <p className="mt-4 text-lg font-bold text-emerald-400">
                    {formatNaira(7500)}
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-xl border border-slate-700 py-3 text-sm font-semibold"
                >
                  Back
                </button>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950"
                >
                  Review booking
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">
                  Confirm ride details
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Review your request before dispatch begins.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-5 text-sm">
                <div>
                  <p className="text-xs text-slate-500">
                    Pickup
                  </p>
                  <p className="mt-1 font-medium">
                    {formData.pickupLocation}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Destination
                  </p>
                  <p className="mt-1 font-medium">
                    {formData.dropoffLocation}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-slate-800 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Estimated time
                    </p>
                    <p className="mt-1 font-medium">
                      {formData.estimatedMins} mins
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Fare
                    </p>
                    <p className="mt-1 font-bold text-emerald-400">
                      {formatNaira(formData.totalFare)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={loading}
                  className="rounded-xl border border-slate-700 py-3 text-sm font-semibold"
                >
                  Back
                </button>

                <button
                  type="button"
                  onClick={handleBooking}
                  disabled={loading}
                  className="rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
                >
                  {loading
                    ? "Requesting ride..."
                    : "Confirm & book"}
                </button>
              </div>
            </div>
          )}

          {step === 4 && activeTrip && (
            <div className="space-y-5">
              <div className="text-center">
                <span className="inline-flex rounded-full border border-emerald-700 bg-emerald-950 px-4 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {activeTrip.status}
                </span>

                <h2 className="mt-4 text-xl font-bold">
                  Your ride request is active
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Pitakwa Waka is tracking this booking against
                  your rider account.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-5 text-sm">
                <div>
                  <p className="text-xs text-slate-500">
                    Booking ID
                  </p>
                  <p className="mt-1 break-all font-mono text-xs">
                    {activeTrip.id}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Pickup
                  </p>
                  <p className="mt-1 font-medium">
                    {activeTrip.pickupLocation}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Destination
                  </p>
                  <p className="mt-1 font-medium">
                    {activeTrip.dropoffLocation}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-slate-800 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Fare
                    </p>
                    <p className="mt-1 font-bold text-emerald-400">
                      {formatNaira(activeTrip.totalFare)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      ETA
                    </p>
                    <p className="mt-1 font-medium">
                      {activeTrip.estimatedMins} mins
                    </p>
                  </div>
                </div>

                {activeTrip.driverName && (
                  <div className="border-t border-slate-800 pt-4">
                    <p className="text-xs text-slate-500">
                      Assigned driver
                    </p>
                    <p className="mt-1 font-semibold">
                      {activeTrip.driverName}
                    </p>

                    {activeTrip.vehicleModel && (
                      <p className="mt-1 text-xs text-slate-400">
                        {activeTrip.vehicleModel}
                        {activeTrip.licensePlate
                          ? ` Ã‚Â· ${activeTrip.licensePlate}`
                          : ""}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {TERMINAL_STATUSES.has(activeTrip.status) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTrip(null);
                    setFormData(DEFAULT_FORM);
                    setMessage("");
                    setStep(1);
                  }}
                  className="w-full rounded-xl border border-slate-700 py-3 text-sm font-semibold"
                >
                  Book another ride
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {tripSyncError ? (
        <p
          role="alert"
          style={{
            marginTop: 16,
            fontWeight: 700,
          }}
        >
          {tripSyncError}
        </p>
      ) : null}

      {activeTrip ? (
        <RiderLiveTripCard
          trip={activeTrip}
          onCancel={cancelRiderTrip}
          cancelling={cancellingTrip}
        />
      ) : null}
</main>
  );
}
