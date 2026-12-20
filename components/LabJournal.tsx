'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { auth, db, testConnection } from '@/lib/firebase';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BookOpen, Plus, Save, CheckCircle, AlertTriangle, Database, Download, ChevronDown, ChevronUp } from 'lucide-react';
import { CHROMOSOME_SEED_ENTRY, clampExperimentPayload, downloadMarkdownFile } from '@/lib/seedEntries';

interface ExperimentNote {
  id?: string;
  title: string;
  type: string;
  data: string;
  createdAt?: any;
}

export default function LabJournal() {
  const [user, setUser] = useState<User | null>(null);
  const [notes, setNotes] = useState<ExperimentNote[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('Amphibian Genetics');
  const [data, setData] = useState('');
  const [loading, setLoading] = useState(false);
  const [importingSeed, setImportingSeed] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const hasChromosomeEntry = notes.some(
    (note) => note.title.trim().toLowerCase() === CHROMOSOME_SEED_ENTRY.title.toLowerCase()
  );

  const fetchNotes = useCallback(async (uid: string) => {
    try {
      const q = query(collection(db, 'experiments'), where('userId', '==', uid));
      const snapshot = await getDocs(q);
      const list: ExperimentNote[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as ExperimentNote);
      });
      setNotes(list);
    } catch (e) {
      console.error('Error fetching notes:', e);
      setStatusMessage({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Unable to load lab records.',
      });
    }
  }, []);

  useEffect(() => {
    testConnection().then(setDbStatus);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchNotes(currentUser.uid);
      } else {
        setNotes([]);
      }
    });
    return () => unsubscribe();
  }, [fetchNotes]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    if (!user) {
      setStatusMessage({ kind: 'error', text: 'Please sign in to save experiments to Firestore.' });
      return;
    }
    if (!title.trim() || !data.trim()) {
      setStatusMessage({ kind: 'error', text: 'Please enter both a title and observations.' });
      return;
    }

    try {
      setLoading(true);
      const payload = clampExperimentPayload(title, type, data);
      await addDoc(collection(db, 'experiments'), {
        userId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setData('');
      setStatusMessage({ kind: 'success', text: 'Lab record saved to Firestore.' });
      await fetchNotes(user.uid);
    } catch (e: unknown) {
      setStatusMessage({
        kind: 'error',
        text: `Error saving: ${e instanceof Error ? e.message : 'Unexpected error'}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImportChromosomeEntry = async () => {
    setStatusMessage(null);
    if (!user) {
      setStatusMessage({
        kind: 'error',
        text: 'Please sign in with Google in the top bar to save the chromosome analysis to Firestore.',
      });
      return;
    }
    if (hasChromosomeEntry) {
      setStatusMessage({
        kind: 'success',
        text: 'The "What is a chromosome?" analysis is already saved in your Firestore Lab Journal.',
      });
      return;
    }

    try {
      setImportingSeed(true);
      const payload = clampExperimentPayload(
        CHROMOSOME_SEED_ENTRY.title,
        CHROMOSOME_SEED_ENTRY.type,
        CHROMOSOME_SEED_ENTRY.analysis
      );
      await addDoc(collection(db, 'experiments'), {
        userId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
      setStatusMessage({
        kind: 'success',
        text: 'Saved "What is a chromosome?" analysis to Firestore.',
      });
      await fetchNotes(user.uid);
    } catch (e: unknown) {
      setStatusMessage({
        kind: 'error',
        text: `Error saving chromosome entry: ${e instanceof Error ? e.message : 'Unexpected error'}`,
      });
    } finally {
      setImportingSeed(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-500/20 p-8 rounded-3xl shadow-2xl flex items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Firestore Persistent Storage</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Lab Journal & Research Records</h1>
          <p className="text-slate-300 text-sm">Save your amphibian breeding outcomes, physical calculations, and chemical cognition notes securely.</p>
        </div>
        <div className="hidden md:flex items-center space-x-2 bg-slate-950 px-4 py-2 rounded-xl border border-slate-800 shrink-0">
          {dbStatus ? (
            <>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-emerald-300 font-medium">Firestore Connected</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-amber-300 font-medium">Connecting DB...</span>
            </>
          )}
        </div>
      </div>

      {/* Ready-to-save Chromosome Analysis banner */}
      <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white">Queued Entry: &quot;What is a chromosome?&quot;</h3>
          <p className="text-xs text-slate-300">
            Save the full Gemini Expert Analysis on nucleosomes, lampbrush chromosomes, polyploidy, and chemical ecology to your Firestore journal.
          </p>
        </div>
        <button
          type="button"
          onClick={handleImportChromosomeEntry}
          disabled={importingSeed || hasChromosomeEntry}
          className="flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-slate-950 transition-colors disabled:opacity-60 shrink-0"
        >
          <Database className="w-4 h-4" />
          <span>
            {hasChromosomeEntry
              ? 'Already in Firestore'
              : importingSeed
                ? 'Saving...'
                : 'Save to Firestore'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* New Note Form */}
        <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-2xl backdrop-blur-sm space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Plus className="w-5 h-5 text-emerald-400" />
            <span>New Lab Entry</span>
          </h2>

          {statusMessage && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                statusMessage.kind === 'error'
                  ? 'bg-red-950/50 border-red-500/40 text-red-200'
                  : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {user ? (
            <form onSubmit={handleSaveNote} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Experiment Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Green Frog Intersex Hypothesis #4"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Category</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Amphibian Genetics">Amphibian Genetics</option>
                  <option value="Endocrine Toxicology">Endocrine Toxicology</option>
                  <option value="Speed of Light Physics">Speed of Light Physics</option>
                  <option value="Chemical Cognition">Chemical Cognition</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Notes & Observations</label>
                <textarea
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  placeholder="Record observed phenotypic traits, genetic ratios, or calculation formulas..."
                  className="w-full h-32 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold py-2.5 rounded-xl text-xs transition-all shadow-lg shadow-emerald-900/30"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Saving to Firestore...' : 'Save Lab Record'}</span>
              </button>
            </form>
          ) : (
            <div className="p-6 bg-slate-950/80 border border-slate-800 rounded-xl text-center space-y-3">
              <p className="text-xs text-slate-300">Sign in with Google in the navigation bar to save and sync your lab journal records across devices.</p>
            </div>
          )}
        </div>

        {/* Saved Notes List */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            <span>Saved Experiment Logs ({notes.length})</span>
          </h2>

          {notes.length === 0 ? (
            <div className="p-12 bg-slate-900/40 border border-slate-800 rounded-2xl text-center space-y-3">
              <p className="text-sm text-slate-400">No lab entries recorded yet. Create your first experiment note on the left!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notes.map((note) => {
                const noteKey = note.id ?? note.title;
                const isExpanded = expandedId === noteKey;
                const isLong = note.data.length > 360;
                return (
                  <div
                    key={noteKey}
                    className={`bg-slate-900/80 border border-slate-800 p-5 rounded-2xl space-y-3 backdrop-blur-sm ${
                      isExpanded ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] rounded-full font-semibold">
                        {note.type}
                      </span>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-slate-500 font-mono">
                          {note.createdAt?.toDate ? new Date(note.createdAt.toDate()).toLocaleDateString() : 'Just now'}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadMarkdownFile(note.title, `# ${note.title}\n\n${note.data}\n`)}
                          className="text-slate-400 hover:text-emerald-400 transition-colors p-1"
                          title="Download as Markdown"
                          aria-label={`Download ${note.title} as Markdown`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="text-sm font-bold text-white">{note.title}</h3>
                    <p
                      className={`text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap bg-slate-950/60 p-3 rounded-xl border border-slate-800 ${
                        isExpanded ? 'max-h-[32rem] overflow-y-auto' : 'max-h-40 overflow-hidden'
                      }`}
                    >
                      {note.data}
                    </p>
                    {isLong && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : noteKey)}
                        className="flex items-center space-x-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{isExpanded ? 'Collapse entry' : 'Read full analysis'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
