'use client';

import React, { useState } from 'react';
import { Atom, Cpu, Zap, Calculator, Sparkles } from 'lucide-react';

export default function ChemicalCognitionEngine() {
  const [epsilon, setEpsilon] = useState(8.8541878188e-12);
  const [mu, setMu] = useState(1.25663706127e-6);

  const calculatedC = 1 / Math.sqrt(epsilon * mu);
  const kmPerS = calculatedC / 1000;
  const milesPerS = calculatedC / 1609.344;

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-gradient-to-br from-slate-900 via-cyan-950/40 to-slate-900 border border-cyan-500/20 p-8 rounded-3xl shadow-2xl">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold mb-4">
          <Atom className="w-3.5 h-3.5" />
          <span>Physical Medium & Electromagnetic Wave Speed</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Chemical Cognition & Speed of Light Engine</h1>
        <p className="text-slate-300 text-sm md:text-base max-w-2xl leading-relaxed">
          Exploring James Clerk Maxwell&apos;s 1865 electromagnetic wave formula and how physical vacuum permittivity (&epsilon;₀) and permeability (&mu;₀) dictate the absolute speed of light.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Calculator */}
        <div className="bg-slate-900/80 border border-slate-800 p-6 md:p-8 rounded-2xl backdrop-blur-sm space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-cyan-400" />
            <span>Maxwell Equation Calculator</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Vacuum Permittivity (&epsilon;₀ in F/m)
              </label>
              <input
                type="number"
                step="1e-15"
                value={epsilon}
                onChange={(e) => setEpsilon(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-cyan-300 font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Vacuum Permeability (&mu;₀ in H/m)
              </label>
              <input
                type="number"
                step="1e-11"
                value={mu}
                onChange={(e) => setMu(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-cyan-300 font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="p-6 bg-slate-950/80 border border-cyan-500/30 rounded-xl space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Calculated Speed of Light (c)</span>
            <div className="space-y-1 font-mono">
              <p className="text-lg font-bold text-white">{calculatedC.toLocaleString('en-US', { maximumFractionDigits: 2 })} m/s</p>
              <p className="text-sm text-slate-300">{kmPerS.toLocaleString('en-US', { maximumFractionDigits: 2 })} km/s</p>
              <p className="text-sm text-slate-300">{milesPerS.toLocaleString('en-US', { maximumFractionDigits: 2 })} miles/s</p>
            </div>
          </div>
        </div>

        {/* Conceptual Insight */}
        <div className="bg-slate-900/80 border border-slate-800 p-6 md:p-8 rounded-2xl backdrop-blur-sm space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            <span>The Guitar String Analogy</span>
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Picture plucking a wave down a guitar string. A wave&apos;s speed depends on two physical properties:
          </p>
          <ul className="space-y-3 text-xs text-slate-300">
            <li className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
              <strong className="text-white block mb-1">Stiffness (&epsilon;₀)</strong>
              Measures how much empty space resists or stores an electric field.
            </li>
            <li className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
              <strong className="text-white block mb-1">Inertia (&mu;₀)</strong>
              Measures how much empty space supports a magnetic field.
            </li>
          </ul>
          <p className="text-xs text-slate-400 italic">
            Without aiming a single telescope, Maxwell&apos;s tabletop electromagnetic measurements proved mathematically that light itself is an electromagnetic wave.
          </p>
        </div>
      </div>
    </div>
  );
}
