'use client';

import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import AmphibianExplorer from '@/components/AmphibianExplorer';
import GeneticsSimulator from '@/components/GeneticsSimulator';
import ChemicalCognitionEngine from '@/components/ChemicalCognitionEngine';
import LyriaMusicStudio from '@/components/LyriaMusicStudio';
import LabJournal from '@/components/LabJournal';

export default function Home() {
  const [activeTab, setActiveTab] = useState('biology');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-slate-950">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'biology' && <AmphibianExplorer />}
        {activeTab === 'genetics' && <GeneticsSimulator />}
        {activeTab === 'physics' && <ChemicalCognitionEngine />}
        {activeTab === 'music' && <LyriaMusicStudio />}
        {activeTab === 'journal' && <LabJournal />}
      </main>

      <footer className="border-t border-slate-900 bg-slate-950/90 py-6 text-center text-xs text-slate-500">
        <p>Amphibian Bio-Genetics & Chemical Cognition Lab — Powered by Google AI Studio & Firebase</p>
      </footer>
    </div>
  );
}
