'use client';

import React, { useEffect, useState } from 'react';
import { Dna, Sparkles, AlertCircle, CheckCircle2, ShieldAlert, Cpu, RefreshCw, Database, Download, BookOpen } from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CHROMOSOME_SEED_ENTRY, clampExperimentPayload, downloadMarkdownFile } from '@/lib/seedEntries';

export default function AmphibianExplorer() {
  const [selectedTopic, setSelectedTopic] = useState<'overview' | 'intersex' | 'atrazine' | 'ohio'>('overview');
  const [aiQuery, setAiQuery] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleAskGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;

    try {
      setLoading(true);
      setExportStatus(null);
      setAiResponse('');
      const submittedPrompt = aiQuery.trim();
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `As an expert amphibian biologist and chemical ecologist, answer this inquiry with scientific rigor and detail: ${submittedPrompt}`,
          model: 'gemini-helium',
          highThinking: true,
          stream: true,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        if (contentType.includes('application/json')) {
          const data = await res.json().catch(() => null);
          setAiResponse(data?.error || `Request failed (${res.status}).`);
        } else {
          setAiResponse(
            `The server returned an unexpected response (HTTP ${res.status}). Please wait a moment and try again.`
          );
        }
        return;
      }

      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        setLastQuery(submittedPrompt);
        setAiResponse(data?.text || 'No response received.');
        return;
      }

      if (contentType.includes('text/html')) {
        setAiResponse('The server returned an HTML page instead of an analysis (the request may have timed out). Please try again.');
        return;
      }

      if (!res.body) {
        const text = await res.text();
        setLastQuery(submittedPrompt);
        setAiResponse(text || 'No response received.');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';
      setLastQuery(submittedPrompt);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setAiResponse(accumulated);
      }

      accumulated += decoder.decode();
      setAiResponse(accumulated || 'No response received.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected error';
      setAiResponse(`Error: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadChromosomeEntry = () => {
    setAiQuery(CHROMOSOME_SEED_ENTRY.prompt);
    setLastQuery(CHROMOSOME_SEED_ENTRY.prompt);
    setAiResponse(CHROMOSOME_SEED_ENTRY.analysis);
    setExportStatus(null);
  };

  const handleExportToFirestore = async () => {
    if (!aiResponse.trim()) return;
    setExportStatus(null);
    if (!user) {
      setExportStatus({
        kind: 'error',
        text: 'Please sign in with Google in the top bar before exporting to Firestore.',
      });
      return;
    }

    try {
      setExporting(true);
      const title = lastQuery || aiQuery || 'Gemini Biological Analysis';
      const payload = clampExperimentPayload(title, 'Amphibian Genetics', aiResponse);
      await addDoc(collection(db, 'experiments'), {
        userId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
      setExportStatus({
        kind: 'success',
        text: `Exported "${payload.title}" to Firestore Lab Journal.`,
      });
    } catch (err: unknown) {
      setExportStatus({
        kind: 'error',
        text: `Export failed: ${err instanceof Error ? err.message : 'Unexpected error'}`,
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!aiResponse.trim()) return;
    const title = lastQuery || aiQuery || 'gemini-biological-analysis';
    const content = `# ${title}\n\n${aiResponse}\n`;
    downloadMarkdownFile(title, content);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-500/20 p-8 md:p-12 shadow-2xl">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Dna className="w-64 h-64 text-emerald-400" />
        </div>
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Biological Research & Endocrine Analysis</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white mb-4">
            Amphibian Intersex Biology & Reproductive Truth
          </h1>
          <p className="text-slate-300 text-base md:text-lg leading-relaxed mb-6">
            Investigating wild sex reversal, North American green frogs (<span className="italic">Lithobates clamitans</span>) in Ohio habitats, and the scientific reality behind intersex phenotypes versus true simultaneous hermaphroditism.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setSelectedTopic('overview')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedTopic === 'overview' ? 'bg-emerald-600 text-slate-950 font-bold shadow-lg shadow-emerald-900/30' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'}`}
            >
              Simultaneous vs Intersex
            </button>
            <button
              onClick={() => setSelectedTopic('ohio')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedTopic === 'ohio' ? 'bg-emerald-600 text-slate-950 font-bold shadow-lg shadow-emerald-900/30' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'}`}
            >
              Ohio Green Frogs
            </button>
            <button
              onClick={() => setSelectedTopic('atrazine')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedTopic === 'atrazine' ? 'bg-emerald-600 text-slate-950 font-bold shadow-lg shadow-emerald-900/30' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'}`}
            >
              Endocrine Disruption
            </button>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {selectedTopic === 'overview' && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 md:p-8 space-y-6 backdrop-blur-sm">
              <h2 className="text-2xl font-bold text-white flex items-center space-x-3">
                <Dna className="w-6 h-6 text-emerald-400" />
                <span>Intersex Traits vs. True Hermaphrodites</span>
              </h2>
              <p className="text-slate-300 leading-relaxed">
                Frogs are <strong className="text-white">not simultaneous functional hermaphrodites</strong> (like earthworms or certain snails) that normally carry fully functional male and female reproductive tracts simultaneously throughout adult life.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
                  <h3 className="font-semibold text-emerald-400 flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Intersex Frogs</span>
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Individuals (such as genetic males) possessing immature ovarian tissue or eggs developing inside their testes. Fertility is often severely reduced or completely impaired.
                  </p>
                </div>
                <div className="p-5 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
                  <h3 className="font-semibold text-cyan-400 flex items-center space-x-2">
                    <RefreshCw className="w-4 h-4" />
                    <span>Sex-Reversed Frogs</span>
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Genetically one sex (e.g., ZZ males or XX females) that develop complete anatomical and physiological characteristics of the opposite sex due to environmental or hormonal triggers during larval development.
                  </p>
                </div>
              </div>
            </div>
          )}

          {selectedTopic === 'ohio' && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 md:p-8 space-y-6 backdrop-blur-sm">
              <h2 className="text-2xl font-bold text-white flex items-center space-x-3">
                <Sparkles className="w-6 h-6 text-emerald-400" />
                <span>Ohio Green Frogs (<span className="italic">Lithobates clamitans</span>)</span>
              </h2>
              <p className="text-slate-300 leading-relaxed">
                The North American green frog is one of the most widespread amphibian species across Ohio wetlands, ponds, and slow streams. Field studies in natural, unpolluted habitats occasionally document low baseline rates of natural sex reversal and gonadal anomalies.
              </p>
              <div className="p-5 bg-emerald-950/20 border border-emerald-500/30 rounded-xl space-y-3">
                <h3 className="text-sm font-semibold text-emerald-300">Key Ecological Findings in Ohio Watersheds</h3>
                <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside">
                  <li>Natural developmental plasticity allows temperature and larval density to influence sex determination ratios.</li>
                  <li>Low-frequency intersex anomalies occur naturally without chemical contamination, though agricultural runoff can elevate rates.</li>
                  <li>Verified reports of two intersex frogs successfully mating to produce viable tadpoles remain undocumented in peer-reviewed literature.</li>
                </ul>
              </div>
            </div>
          )}

          {selectedTopic === 'atrazine' && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 md:p-8 space-y-6 backdrop-blur-sm">
              <h2 className="text-2xl font-bold text-white flex items-center space-x-3">
                <ShieldAlert className="w-6 h-6 text-amber-400" />
                <span>Endocrine Disruption & Atrazine Studies</span>
              </h2>
              <p className="text-slate-300 leading-relaxed">
                Agricultural herbicides like <strong className="text-white">atrazine</strong> have been extensively studied for their potential endocrine-disrupting effects on anuran amphibians.
              </p>
              <div className="space-y-4">
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                  <h4 className="text-sm font-medium text-white mb-1">Laboratory Findings (e.g., Tyrone Hayes Research)</h4>
                  <p className="text-xs text-slate-300">
                    Exposing male African clawed frogs (<span className="italic">Xenopus laevis</span>) to low-level atrazine demonstrated aromatase induction, converting testosterone to estrogen, leading to chemical castration, demasculinization, and in some cases female-like egg production.
                  </p>
                </div>
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                  <h4 className="text-sm font-medium text-white mb-1">Regulatory Consensus (EPA Reviews)</h4>
                  <p className="text-xs text-slate-300">
                    Regulatory agencies such as the EPA conducted extensive reviews, concluding that available laboratory and field studies did not consistently reproduce full functional sex reversal at environmental concentrations, sparking ongoing scientific debate.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Gemini AI Expert Assistant */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-emerald-500/30 rounded-2xl p-6 md:p-8 space-y-6 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Gemini High-Thinking Biological Consultant</h3>
                <p className="text-xs text-slate-400">Ask deep questions regarding amphibian genetics, endocrine toxicology, or evolutionary biology.</p>
              </div>
            </div>

            <form onSubmit={handleAskGemini} className="space-y-4">
              <textarea
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="e.g., Explain the chromosomal genetics of ZZ/ZW sex determination in amphibians vs XX/XY mammals..."
                className="w-full h-28 bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleLoadChromosomeEntry}
                  className="flex items-center space-x-2 bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 px-3.5 py-2 rounded-xl text-xs font-medium transition-all"
                >
                  <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Load &quot;What is a chromosome?&quot;</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold px-5 py-2.5 rounded-xl text-sm transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{loading ? 'Analyzing with High Thinking...' : 'Query Gemini AI'}</span>
                </button>
              </div>
            </form>

            {aiResponse && (
              <div className="mt-6 p-5 bg-slate-950/90 border border-emerald-500/30 rounded-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">Gemini Expert Analysis</h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .md</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportToFirestore}
                      disabled={exporting}
                      className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-slate-950 transition-colors disabled:opacity-50"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>{exporting ? 'Exporting...' : 'Export to Firestore'}</span>
                    </button>
                  </div>
                </div>

                {exportStatus && (
                  <div
                    className={`p-3 rounded-lg text-xs border ${
                      exportStatus.kind === 'error'
                        ? 'bg-red-950/50 border-red-500/40 text-red-200'
                        : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                    }`}
                  >
                    {exportStatus.text}
                  </div>
                )}

                <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-mono bg-slate-900/50 p-4 rounded-lg border border-slate-800 max-h-[32rem] overflow-y-auto">
                  {aiResponse}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4 backdrop-blur-sm">
            <h3 className="text-lg font-bold text-white flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-emerald-400" />
              <span>Quick Biological Facts</span>
            </h3>
            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                <span className="font-semibold text-white block mb-1">Chromosome Systems</span>
                Frogs exhibit both XX/XY (e.g., green frogs) and ZZ/ZW (e.g., African clawed frogs) genetic sex determination systems.
              </div>
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                <span className="font-semibold text-white block mb-1">Fertility Limitations</span>
                Most intersex frogs suffer from germ cell depletion or gamete malformation, preventing successful reproduction.
              </div>
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                <span className="font-semibold text-white block mb-1">Ohio Wildlife Status</span>
                Protected wetland reserves in Ohio maintain stable amphibian populations under state monitoring programs.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
