'use client';

import React, { useRef, useState } from 'react';
import { Music, Sparkles, Play, Pause, Disc, Radio, AlertCircle } from 'lucide-react';

export default function LyriaMusicStudio() {
  const [prompt, setPrompt] = useState('Ambient chemical engineering lab soundscape with pulsing electronic synthesizer rhythms and organic ambient pads');
  const [duration, setDuration] = useState('45 seconds');
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleGenerateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    try {
      setLoading(true);
      setErrorText('');
      setResultText('');
      setIsPlaying(false);

      const res = await fetch('/api/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, duration }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAudioUrl('');
        setErrorText(
          `The server returned an unexpected response (HTTP ${res.status}). Please wait a moment and try again.`
        );
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        setAudioUrl('');
        setErrorText(data.error || `Music generation failed (${res.status}).`);
        return;
      }

      setResultText(data.text || 'Music generated successfully.');
      setAudioUrl(data.audioUrl || '');
    } catch (err: unknown) {
      setAudioUrl('');
      setErrorText(err instanceof Error ? err.message : 'Unexpected network error.');
    } finally {
      setLoading(false);
    }
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : 'Unable to start audio playback.');
      }
    } else {
      audio.pause();
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-gradient-to-br from-slate-900 via-purple-950/40 to-slate-900 border border-purple-500/20 p-8 rounded-3xl shadow-2xl">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400 text-xs font-semibold mb-4">
          <Music className="w-3.5 h-3.5" />
          <span>Lyria 4 AI Music Generation</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Laboratory Music for Chemical Engineering AI</h1>
        <p className="text-slate-300 text-sm md:text-base max-w-2xl leading-relaxed">
          Generate immersive full-length songs, instrumental audio references, and chemical engineering soundscapes powered by Google&apos;s state-of-the-art Lyria 4 model.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Generator Form */}
        <div className="bg-slate-900/80 border border-slate-800 p-6 md:p-8 rounded-2xl backdrop-blur-sm space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Radio className="w-5 h-5 text-purple-400" />
            <span>Soundscape Generator Prompt</span>
          </h2>

          <form onSubmit={handleGenerateMusic} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Musical Theme / Chemical Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full h-28 bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-200 focus:outline-none focus:border-purple-500 resize-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value="45 seconds">45-Second Lab Cue</option>
                <option value="2 minutes">2-Minute Full Track</option>
                <option value="5 minutes">5-Minute Immersive Lab Session</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 bg-purple-600 hover:bg-purple-500 text-slate-950 font-semibold py-3 rounded-xl text-sm transition-all shadow-lg shadow-purple-900/30 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Synthesizing Lyria 4 Audio...' : 'Generate Laboratory Track'}</span>
            </button>
          </form>
        </div>

        {/* Player & Results */}
        <div className="bg-slate-900/80 border border-slate-800 p-6 md:p-8 rounded-2xl backdrop-blur-sm space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <Disc className={`w-5 h-5 text-purple-400 ${loading || isPlaying ? 'animate-spin' : ''}`} />
              <span>Audio Output & Playback</span>
            </h2>

            {errorText && (
              <div className="p-4 bg-red-950/50 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p>{errorText}</p>
              </div>
            )}

            {resultText ? (
              <div className="p-4 bg-slate-950/80 border border-purple-500/30 rounded-xl space-y-3 font-mono text-xs text-slate-300">
                <span className="text-purple-400 font-bold block uppercase tracking-wider">Lyria 4 Status</span>
                <p>{resultText}</p>
              </div>
            ) : !errorText ? (
              <p className="text-slate-400 text-xs italic">Generate a track to preview your chemical engineering lab soundscape.</p>
            ) : null}
          </div>

          {audioUrl && (
            <div className="p-5 bg-slate-950 border border-purple-500/40 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
                    <Music className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Chemical Cognition Theme</h4>
                    <p className="text-[10px] text-slate-400">Lyria 4 Generated Audio</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={togglePlayback}
                  className="p-3 bg-purple-600 hover:bg-purple-500 text-slate-950 rounded-full transition-colors"
                  aria-label={isPlaying ? 'Pause track' : 'Play track'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
              </div>
              <audio
                ref={audioRef}
                src={audioUrl}
                loop
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                controls
                className="w-full accent-purple-500"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
