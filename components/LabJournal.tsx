'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  auth,
  checkExperimentExists,
  createExperimentBatch,
  deleteExperimentBatch,
  EXPERIMENTS_PAGE_SIZE,
  fetchExperimentsPage,
  fetchUserStatsCount,
  parseFirestoreErrorMessage,
  testConnection,
  type ExperimentRecord,
} from '@/lib/firebase';
import { type QueryDocumentSnapshot } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BookOpen,
  Plus,
  Save,
  CheckCircle,
  AlertTriangle,
  Database,
  Download,
  ChevronDown,
  ChevronUp,
  Trash2,
} from 'lucide-react';
import {
  ALLOWED_EXPERIMENT_TYPES,
  CHROMOSOME_SEED_ENTRY,
  clampExperimentPayload,
  downloadMarkdownFile,
} from '@/lib/seedEntries';

function formatNoteDate(value: unknown): string {
  if (value && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  return 'Just now';
}

export default function LabJournal() {
  const [user, setUser] = useState<User | null>(null);
  const [notes, setNotes] = useState<ExperimentRecord[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [lastCursor, setLastCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [usedFallbackOrder, setUsedFallbackOrder] = useState(false);
  const [seedExistsInDb, setSeedExistsInDb] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<string>(ALLOWED_EXPERIMENT_TYPES[0]);
  const [data, setData] = useState('');
  const [loading, setLoading] = useState(false);
  const [importingSeed, setImportingSeed] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const hasChromosomeEntry =
    seedExistsInDb ||
    notes.some((note) => note.title.trim().toLowerCase() === CHROMOSOME_SEED_ENTRY.title.toLowerCase());

  const loadInitialData = useCallback(async (uid: string) => {
    setLoadingPage(true);
    setStatusMessage(null);
    const seedDocId = `seed-chromosome-${uid}`;
    try {
      const [page, statsCount, seedPresent] = await Promise.all([
        fetchExperimentsPage(uid, null, EXPERIMENTS_PAGE_SIZE),
        fetchUserStatsCount(uid).catch(() => null),
        checkExperimentExists(seedDocId).catch(() => false),
      ]);
      setNotes(page.items);
      setLastCursor(page.lastCursor);
      setHasMore(page.hasMore);
      setUsedFallbackOrder(page.usedFallbackOrder);
      setTotalCount(statsCount);
      setSeedExistsInDb(seedPresent);
    } catch (e) {
      setStatusMessage({
        kind: 'error',
        text: parseFirestoreErrorMessage(e),
      });
    } finally {
      setLoadingPage(false);
    }
  }, []);

  useEffect(() => {
    testConnection().then(setDbStatus);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await loadInitialData(currentUser.uid);
      } else {
        setNotes([]);
        setTotalCount(null);
        setLastCursor(null);
        setHasMore(false);
        setSeedExistsInDb(false);
      }
    });
    return () => unsubscribe();
  }, [loadInitialData]);

  const handleLoadMore = async () => {
    if (!user || !lastCursor || loadingPage) return;
    try {
      setLoadingPage(true);
      const page = await fetchExperimentsPage(user.uid, lastCursor, EXPERIMENTS_PAGE_SIZE);
      setNotes((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        return [...prev, ...page.items.filter((item) => !existingIds.has(item.id))];
      });
      setLastCursor(page.lastCursor);
      setHasMore(page.hasMore);
    } catch (e) {
      setStatusMessage({
        kind: 'error',
        text: parseFirestoreErrorMessage(e),
      });
    } finally {
      setLoadingPage(false);
    }
  };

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
      const created = await createExperimentBatch({
        uid: user.uid,
        ...payload,
      });
      // Optimistically prepend to local list (0 extra Firestore read operations)
      setNotes((prev) => [created, ...prev]);
      setTotalCount((prev) => (typeof prev === 'number' ? prev + 1 : prev));
      setTitle('');
      setData('');
      setStatusMessage({ kind: 'success', text: 'Lab record saved atomically to Firestore.' });
    } catch (e: unknown) {
      setStatusMessage({
        kind: 'error',
        text: `Error saving: ${parseFirestoreErrorMessage(e)}`,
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
      const seedDocId = `seed-chromosome-${user.uid}`;
      const payload = clampExperimentPayload(
        CHROMOSOME_SEED_ENTRY.title,
        CHROMOSOME_SEED_ENTRY.type,
        CHROMOSOME_SEED_ENTRY.analysis
      );
      const created = await createExperimentBatch({
        uid: user.uid,
        docId: seedDocId,
        ...payload,
      });
      setSeedExistsInDb(true);
      setNotes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setTotalCount((prev) => (typeof prev === 'number' ? prev + 1 : prev));
      setStatusMessage({
        kind: 'success',
        text: 'Saved "What is a chromosome?" analysis atomically to Firestore.',
      });
    } catch (e: unknown) {
      setStatusMessage({
        kind: 'error',
        text: `Error saving chromosome entry: ${parseFirestoreErrorMessage(e)}`,
      });
    } finally {
      setImportingSeed(false);
    }
  };

  const handleDeleteNote = async (note: ExperimentRecord) => {
    if (!user || deletingId) return;
    setStatusMessage(null);
    try {
      setDeletingId(note.id);
      await deleteExperimentBatch(user.uid, note.id, totalCount);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      setTotalCount((prev) => (typeof prev === 'number' && prev > 0 ? prev - 1 : prev));
      if (note.id === `seed-chromosome-${user.uid}`) {
        setSeedExistsInDb(false);
      }
      if (expandedId === note.id) {
        setExpandedId(null);
      }
      setStatusMessage({ kind: 'success', text: `Deleted "${note.title}" from Firestore.` });
    } catch (e: unknown) {
      setStatusMessage({
        kind: 'error',
        text: `Error deleting: ${parseFirestoreErrorMessage(e)}`,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const displayCount = typeof totalCount === 'number' ? totalCount : notes.length;

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-500/20 p-8 rounded-3xl shadow-2xl flex items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Firestore Persistent Storage</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Lab Journal & Research Records</h1>
          <p className="text-slate-300 text-sm">
            Owner-isolated, paginated records ({EXPERIMENTS_PAGE_SIZE} per page) with atomic batch counters.
          </p>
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

      {usedFallbackOrder && (
        <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-2xl text-xs text-amber-200 flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Composite index for sorted pagination is not active yet. Deploy <code className="font-mono">firestore.indexes.json</code> in Firebase to enable full cursor ordering across large journals.
          </p>
        </div>
      )}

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
                  maxLength={200}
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
                  {ALLOWED_EXPERIMENT_TYPES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Notes & Observations</label>
                <textarea
                  maxLength={25000}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  placeholder="Record observed phenotypic traits, genetic ratios, or calculation formulas..."
                  className="w-full h-32 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold py-2.5 rounded-xl text-xs transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-50"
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
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              <span>Saved Experiment Logs ({displayCount})</span>
            </h2>
            {notes.length > 0 && (
              <span className="text-[11px] text-slate-400 font-mono">
                Showing {notes.length}
                {typeof totalCount === 'number' ? ` of ${totalCount}` : ''}
              </span>
            )}
          </div>

          {loadingPage && notes.length === 0 ? (
            <div className="p-12 bg-slate-900/40 border border-slate-800 rounded-2xl text-center">
              <p className="text-sm text-slate-400">Loading your lab records...</p>
            </div>
          ) : notes.length === 0 ? (
            <div className="p-12 bg-slate-900/40 border border-slate-800 rounded-2xl text-center space-y-3">
              <p className="text-sm text-slate-400">No lab entries recorded yet. Create your first experiment note on the left!</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notes.map((note) => {
                  const isExpanded = expandedId === note.id;
                  const isLong = note.data.length > 280;
                  const previewText = note.summary || note.data.slice(0, 280);
                  return (
                    <div
                      key={note.id}
                      className={`bg-slate-900/80 border border-slate-800 p-5 rounded-2xl space-y-3 backdrop-blur-sm ${
                        isExpanded ? 'md:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] rounded-full font-semibold">
                          {note.type}
                        </span>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[10px] text-slate-500 font-mono">
                            {formatNoteDate(note.createdAt)}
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
                          <button
                            type="button"
                            disabled={deletingId === note.id}
                            onClick={() => handleDeleteNote(note)}
                            className="text-slate-400 hover:text-red-400 transition-colors p-1 disabled:opacity-40"
                            title="Delete record"
                            aria-label={`Delete ${note.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-sm font-bold text-white">{note.title}</h3>
                      <p
                        className={`text-xs text-slate-300 leading-relaxed font-mono whitespace-pre-wrap bg-slate-950/60 p-3 rounded-xl border border-slate-800 ${
                          isExpanded ? 'max-h-[32rem] overflow-y-auto' : 'max-h-36 overflow-hidden'
                        }`}
                      >
                        {isExpanded ? note.data : previewText}
                        {!isExpanded && isLong ? '…' : ''}
                      </p>
                      {isLong && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : note.id)}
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

              {hasMore && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingPage}
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors disabled:opacity-50"
                  >
                    {loadingPage ? 'Loading more...' : `Load next ${EXPERIMENTS_PAGE_SIZE} records`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
