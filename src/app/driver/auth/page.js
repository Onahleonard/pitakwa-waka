"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Lock, Car } from "lucide-react";

export default function DriverLogin() {
  const [driverId, setDriverId] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  const handleLogin = (e) => {
    e.preventDefault();
    if (driverId && password) {
      router.push("/driver");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto border border-emerald-500/20">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Driver Portal Access</h1>
          <p className="text-xs text-slate-400">Restricted to onboarded Pitakwa Waka drivers</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-[11px] text-slate-400 font-medium">Driver ID / License No.</label>
            <input
              type="text"
              required
              placeholder="PH-DRV-0000"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 font-medium">Passcode</label>
            <input
              type="password"
              required
              placeholder="********"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition"
          >
            Authenticate Driver
          </button>
        </form>
      </div>
    </div>
  );
}
