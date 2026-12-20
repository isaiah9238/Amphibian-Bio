'use client';

import React, { useState } from 'react';
import { FlaskConical, Dna, Sparkles, RefreshCw, Layers } from 'lucide-react';

export default function GeneticsSimulator() {
  const [system, setSystem] = useState<'XX/XY' | 'ZZ/ZW'>('XX/XY');
  const [parent1Type, setParent1Type] = useState<'normal' | 'sex_reversed' | 'intersex'>('normal');
  const [parent2Type, setParent2Type] = useState<'normal' | 'sex_reversed' | 'intersex'>('sex_reversed');

  // Calculate offspring genotypes based on system and parents
  const getOffspringPrediction = () => {
    if (system === 'XX/XY') {
      // Normal Female: XX, Normal Male: XY
      // Sex-reversed Female (from XY genotypic male): XX (phenotypically female)
      // Sex-reversed Male (from XX genotypic female): XY or YY (if YY viable)
      let p1Genotype = parent1Type === 'normal' ? 'XX' : parent1Type === 'sex_reversed' ? 'XY (pheno: Female)' : 'XX (Intersex)';
      let p2Genotype = parent2Type === 'normal' ? 'XY' : parent2Type === 'sex_reversed' ? 'XX (pheno: Male)' : 'XY (Intersex)';
      
      let outcomes = [
        { cross: 'XX x XY', ratio: '50% XX (Female), 50% XY (Male)', viability: 'High (Normal)' },
        { cross: 'XY (sex-rev Female) x XY (Normal Male)', ratio: '25% XX (Female), 50% XY (Male), 25% YY (Supermale)', viability: 'Medium (YY viable in some species)' },
        { cross: 'Intersex Cross', ratio: 'Reduced gamete viability, high embryonic mortality', viability: 'Low / Infertile' }
      ];

      return { p1Genotype, p2Genotype, outcomes };
    } else {
      // ZZ/ZW system (e.g. birds, some amphibians)
      // Normal Female: ZW, Normal Male: ZZ
      // Sex-reversed Male (from ZW genotypic female): ZZ
      let p1Genotype = parent1Type === 'normal' ? 'ZW (Female)' : parent1Type === 'sex_reversed' ? 'ZZ (pheno: Male)' : 'ZW (Intersex)';
      let p2Genotype = parent2Type === 'normal' ? 'ZZ (Male)' : parent2Type === 'sex_reversed' ? 'ZW (pheno: Female)' : 'ZZ (Intersex)';

      let outcomes = [
        { cross: 'ZW x ZZ', ratio: '50% ZZ (Male), 50% ZW (Female)', viability: 'High (Normal)' },
        { cross: 'ZZ (sex-rev Male) x ZZ (Normal Male)', ratio: '100% ZZ (All Male tadpoles)', viability: 'High (All-male offspring)' },
        { cross: 'Intersex Cross', ratio: 'Impaired gametogenesis, low hatching success', viability: 'Low' }
      ];

      return { p1Genotype, p2Genotype, outcomes };
    }
  };

  const simResult = getOffspringPrediction();

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-500/20 p-8 rounded-3xl shadow-2xl">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-4">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>Interactive Breeding & Chromosome Laboratory</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Tadpole Genetic Cross Simulator</h1>
        <p className="text-slate-300 text-sm md:text-base max-w-2xl leading-relaxed">
          Simulate chromosomal outcomes when crossing normal, sex-reversed, or intersex anurans across XX/XY and ZZ/ZW genetic systems.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Controls */}
        <div className="space-y-6 bg-slate-900/80 border border-slate-800 p-6 rounded-2xl backdrop-blur-sm">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>Simulation Parameters</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Genetic Sex Determination System</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSystem('XX/XY')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${system === 'XX/XY' ? 'bg-emerald-600 text-slate-950 shadow-lg shadow-emerald-900/30' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  XX / XY (Green Frogs)
                </button>
                <button
                  onClick={() => setSystem('ZZ/ZW')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${system === 'ZZ/ZW' ? 'bg-emerald-600 text-slate-950 shadow-lg shadow-emerald-900/30' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  ZZ / ZW (Clawed Frogs)
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Parent 1 Phenotype / Genotype</label>
              <select
                value={parent1Type}
                onChange={(e) => setParent1Type(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="normal">Normal Parent (Standard Chromosomes)</option>
                <option value="sex_reversed">Sex-Reversed (Genotypic Mismatched)</option>
                <option value="intersex">Intersex (Mixed Gonadal Tissue)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Parent 2 Phenotype / Genotype</label>
              <select
                value={parent2Type}
                onChange={(e) => setParent2Type(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="normal">Normal Parent (Standard Chromosomes)</option>
                <option value="sex_reversed">Sex-Reversed (Genotypic Mismatched)</option>
                <option value="intersex">Intersex (Mixed Gonadal Tissue)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Results / Punnett Display */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 p-6 md:p-8 rounded-2xl backdrop-blur-sm space-y-6">
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <Dna className="w-5 h-5 text-emerald-400" />
              <span>Cross Analysis & Offspring Prediction</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-1">
                <span className="text-xs text-slate-400 uppercase tracking-wider">Parent 1 Profile</span>
                <p className="text-sm font-semibold text-emerald-400">{simResult.p1Genotype}</p>
              </div>
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-1">
                <span className="text-xs text-slate-400 uppercase tracking-wider">Parent 2 Profile</span>
                <p className="text-sm font-semibold text-cyan-400">{simResult.p2Genotype}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200">Predicted Tadpole Outcomes</h3>
              <div className="space-y-3">
                {simResult.outcomes.map((out, idx) => (
                  <div key={idx} className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-emerald-300 block mb-1">{out.cross}</span>
                      <p className="text-xs text-slate-300">{out.ratio}</p>
                    </div>
                    <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-full font-medium">
                      {out.viability}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-xs text-slate-300 leading-relaxed">
              <span className="font-semibold text-emerald-300 block mb-1">Scientific Takeaway</span>
              When sex-reversed parents mate, offspring sex ratios can skew heavily (such as the famous all-male ZZ tadpole outcome in clawed frogs). However, true intersex specimens with impaired gametogenesis typically yield sterile or non-viable zygotes.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
