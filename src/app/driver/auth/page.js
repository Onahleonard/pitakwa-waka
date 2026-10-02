"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";

export default function DriverLogin() {
  const [driverId, setDriverId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const router = useRouter();

  const handleLogin = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: driverId,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.error || "Unable to authenticate driver."
        );
        return;
      }

      const user = data.user;
      const driverProfile = user?.driverProfile;

      const authorizedDriver =
        user?.role === "DRIVER" &&
        user?.status === "ACTIVE" &&
        driverProfile &&
        driverProfile.onboardingStatus === "APPROVED" &&
        driverProfile.verificationStatus === "APPROVED";

      if (!authorizedDriver) {
        await fetch("/api/auth/logout", {
          method: "POST",
        });

        setError(
          "This account is not authorized for driver portal access."
        );

        return;
      }

      router.replace("/driver");
      router.refresh();
    } catch (loginError) {
      console.error("DRIVER_LOGIN_ERROR", loginError);

      setError(
        "Unable to reach the authentication service."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto border border-emerald-500/20">
            <Shield className="w-6 h-6" />
          </div>

          <h1 className="text-xl font-bold text-white">
            Driver Portal Access
          </h1>

          <p className="text-xs text-slate-400">
            Restricted to approved Pitakwa Waka drivers
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="driver-identifier"
              className="text-[11px] text-slate-400 font-medium"
            >
              Driver ID / License No.
            </label>

            <input
              id="driver-identifier"
              type="text"
              required
              autoComplete="username"
              placeholder="PH-DRV-0000"
              value={driverId}
              onChange={(event) =>
                setDriverId(event.target.value)
              }
              className="w-full mt-1 px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="driver-password"
              className="text-[11px] text-slate-400 font-medium"
            >
              Passcode
            </label>

            <input
              id="driver-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="********"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              className="w-full mt-1 px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-bold rounded-xl text-xs transition"
          >
            {submitting
              ? "Authenticating..."
              : "Authenticate Driver"}
          </button>
        </form>
      </div>
    </div>
  );
}
