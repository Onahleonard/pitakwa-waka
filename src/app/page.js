'use client';

import { useState, useEffect } from "react";

export default function PitakwaWakaBooking() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [activeTrip, setActiveTrip] = useState(null);

  const [formData, setFormData] = useState({
    pickupLocation: "",
    dropoffLocation: "",
    priority: "COMFORT_SPEED_SECURITY",
    estimatedMins: 25,
    distanceKm: 12.5,
    totalFare: 4500,
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleBooking = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        const trip = await res.json();
        setActiveTrip(trip);
        setStep(4);
      }
    } catch (err) {
      console.error("Booking error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeTrip) return;

    const interval = setInterval(async () => {
      const res = await fetch("/api/trips");
      const trips = await res.json();
      const current = trips.find((t) => t.id === activeTrip.id);
      if (current) setActiveTrip(current);
    }, 3000);

    return () => clearInterval(interval);
  }, [activeTrip]);

  return (
    <div className="max-w-2xl mx-auto my-10 p-6 bg-white shadow-xl rounded-2xl border border-gray-100">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Pitakwa Waka</h1>
        <p className="text-sm text-gray-500">Premium Ride & Transport Service</p>

        <div className="flex justify-center items-center gap-4 mt-6">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                  step === s
                    ? "bg-black text-white"
                    : step > s
                    ? "bg-green-500 text-white"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                {step > s ? "?" : s}
              </span>
              {s < 3 && <div className="w-12 h-1 bg-gray-200" />}
            </div>
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">1. Where are you heading?</h2>
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Pickup Location</label>
            <input
              type="text"
              name="pickupLocation"
              value={formData.pickupLocation}
              onChange={handleChange}
              placeholder="e.g. GRA Phase 2, Port Harcourt"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Dropoff Location</label>
            <input
              type="text"
              name="dropoffLocation"
              value={formData.dropoffLocation}
              onChange={handleChange}
              placeholder="e.g. Port Harcourt Mall"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none text-black"
            />
          </div>
          <button
            disabled={!formData.pickupLocation || !formData.dropoffLocation}
            onClick={() => setStep(2)}
            className="w-full py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 disabled:opacity-50 transition"
          >
            Continue to Options
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">2. Select Ride Comfort</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => setFormData({ ...formData, totalFare: 4500 })}
              className={`p-4 border rounded-xl text-left ${
                formData.totalFare === 4500 ? "border-black bg-gray-50 text-black" : "border-gray-200 text-black"
              }`}
            >
              <div className="font-bold">Executive Standard</div>
              <div className="text-sm text-gray-500">Comfort & Speed</div>
              <div className="text-lg font-semibold mt-2">?4,500</div>
            </button>
            <button
              onClick={() => setFormData({ ...formData, totalFare: 7500 })}
              className={`p-4 border rounded-xl text-left ${
                formData.totalFare === 7500 ? "border-black bg-gray-50 text-black" : "border-gray-200 text-black"
              }`}
            >
              <div className="font-bold">VIP Premium</div>
              <div className="text-sm text-gray-500">Maximum Security & Luxury</div>
              <div className="text-lg font-semibold mt-2">?7,500</div>
            </button>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="w-1/2 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="w-1/2 py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition"
            >
              Review Booking
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">3. Confirm Ride Details</h2>
          <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm text-gray-700">
            <div><strong>Pickup:</strong> {formData.pickupLocation}</div>
            <div><strong>Destination:</strong> {formData.dropoffLocation}</div>
            <div><strong>Estimated Time:</strong> {formData.estimatedMins} mins</div>
            <div className="text-base font-bold text-black pt-2 border-t">
              Total Amount: ?{formData.totalFare.toLocaleString()}
            </div>
          </div>
          <button
            onClick={handleBooking}
            disabled={loading}
            className="w-full py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition"
          >
            {loading ? "Dispatching Ride..." : "Confirm & Book Now"}
          </button>
        </div>
      )}

      {step === 4 && activeTrip && (
        <div className="text-center space-y-4 py-4">
          <div className="inline-block p-3 bg-green-100 text-green-800 rounded-full text-xs font-bold tracking-wide uppercase">
            Live Status: {activeTrip.status}
          </div>
          <h2 className="text-xl font-bold text-black">Connecting You To Driver...</h2>
          <div className="p-4 border rounded-lg text-left text-sm bg-gray-50 space-y-1 text-black">
            <p><strong>Booking ID:</strong> {activeTrip.id}</p>
            <p><strong>Pickup:</strong> {activeTrip.pickupLocation}</p>
            <p><strong>Dropoff:</strong> {activeTrip.dropoffLocation}</p>
          </div>
          <button
            onClick={() => { setStep(1); setActiveTrip(null); }}
            className="py-2 px-4 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
          >
            Book Another Ride
          </button>
        </div>
      )}
    </div>
  );
}

