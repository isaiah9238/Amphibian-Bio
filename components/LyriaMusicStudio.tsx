'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Music,
  Sparkles,
  Play,
  Pause,
  Disc,
  Radio,
  AlertCircle,
  Volume2,
  VolumeX,
  Download,
} from 'lucide-react';

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function LyriaMusicStudio() {
  const [prompt, setPrompt] = useState(
    'Ambient chemical engineering lab soundscape with pulsing electronic synthesizer rhythms and organic ambient pads'
  );
  const [duration, setDuration] = useState('45 seconds');
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [audioMime, setAudioMime] = useState('audio/mpeg');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [toneStatus, setToneStatus] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    audio.muted = isMuted;
    audio.volume = volume;
  }, [audioUrl, isMuted, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    setIsReady(false);
    setCurrentTime(0);
    setTrackDuration(0);
    audio.load();
  }, [audioUrl]);

  const handleGenerateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    try {
      setLoading(true);
      setErrorText('');
      setResultText('');
      setToneStatus('');
      setIsPlaying(false);
      setIsReady(false);

      const res = await fetch('/api/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, duration }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        if (contentType.includes('application/json')) {
          const data = await res.json().catch(() => null);
          setErrorText(data?.error || `Music generation failed (${res.status}).`);
        } else {
          setErrorText(
            `The server returned an unexpected response (HTTP ${res.status}). Please wait a moment and try again.`
          );
        }
        return;
      }

      if (contentType.includes('audio/')) {
        const blob = await res.blob();
        if (blob.size === 0) {
          setErrorText('Lyria 4 returned an empty audio file.');
          return;
        }
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        const blobUrl = URL.createObjectURL(blob);
        objectUrlRef.current = blobUrl;

        const mime = res.headers.get('x-track-mime') || contentType.split(';')[0] || 'audio/mpeg';
        const rawNotes = res.headers.get('x-track-notes') || '';
        let decodedNotes = 'Laboratory track generated with Lyria 4.';
        if (rawNotes) {
          try {
            decodedNotes = decodeURIComponent(rawNotes);
          } catch {
            decodedNotes = rawNotes;
          }
        }

        setAudioMime(mime);
        setAudioUrl(blobUrl);
        setResultText(decodedNotes);
        return;
      }

      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.audioUrl) {
          setAudioUrl(data.audioUrl);
          setAudioMime(data.mimeType || 'audio/mpeg');
          setResultText(data.text || 'Music generated successfully.');
        } else {
          setErrorText(data?.error || 'No audio data returned by the server.');
        }
        return;
      }

      setErrorText(`Unexpected server response format (${contentType || 'unknown'}).`);
    } catch (err: unknown) {
      setErrorText(err instanceof Error ? err.message : 'Unexpected network error.');
    } finally {
      setLoading(false);
    }
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    setErrorText('');

    if (audio.paused) {
      try {
        audio.muted = false;
        setIsMuted(false);
        if (audio.volume === 0) {
          audio.volume = 0.9;
          setVolume(0.9);
        }
        await audio.play();
      } catch (err) {
        setErrorText(
          `Unable to start playback: ${err instanceof Error ? err.message : 'Check browser audio permissions or click the player controls below.'}`
        );
      }
    } else {
      audio.pause();
    }
  };

  const handleTestTone = async () => {
    try {
      setToneStatus('');
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setToneStatus('Web Audio API is not supported in this browser.');
        return;
      }
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc1.connect(gain);
      osc1.start(now);
      osc1.stop(now + 0.75);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(659.25, now + 0.12);
      osc2.connect(gain);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.75);

      setToneStatus('Test chime played. If you did not hear it, check your tab mute or device volume.');
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1000);
    } catch (err) {
      setToneStatus(`Audio output test failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const handleAudioError = () => {
    const mediaError = audioRef.current?.error;
    const codeMap: Record<number, string> = {
      1: 'Playback was aborted.',
      2: 'A network error interrupted audio loading.',
      3: 'The browser failed to decode the audio stream.',
      4: 'This audio format is not supported by your browser.',
    };
    const detail = mediaError ? codeMap[mediaError.code] || mediaError.message : 'Unknown playback error.';
    setIsPlaying(false);
    setErrorText(`Audio playback error: ${detail}`);
  };

  const fileExtension = audioMime.includes('wav') ? 'wav' : 'mp3';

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-white flex items-center space-x-2">
                <Disc className={`w-5 h-5 text-purple-400 ${loading || isPlaying ? 'animate-spin' : ''}`} />
                <span>Audio Output & Playback</span>
              </h2>
              <button
                type="button"
                onClick={handleTestTone}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 text-purple-400" />
                <span>Test Audio</span>
              </button>
            </div>

            {toneStatus && (
              <div className="p-3 bg-slate-950/80 border border-slate-700 rounded-xl text-xs text-slate-300">
                {toneStatus}
              </div>
            )}

            {errorText && (
              <div className="p-4 bg-red-950/50 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p>{errorText}</p>
              </div>
            )}

            {resultText ? (
              <div className="p-4 bg-slate-950/80 border border-purple-500/30 rounded-xl space-y-2 font-mono text-xs text-slate-300 max-h-40 overflow-y-auto">
                <span className="text-purple-400 font-bold block uppercase tracking-wider">Lyria 4 Notes</span>
                <p className="whitespace-pre-wrap">{resultText}</p>
              </div>
            ) : !errorText ? (
              <p className="text-slate-400 text-xs italic">Generate a track to preview your chemical engineering lab soundscape.</p>
            ) : null}
          </div>

          {audioUrl && (
            <div className="p-5 bg-slate-950 border border-purple-500/40 rounded-xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="p-3 bg-purple-600 hover:bg-purple-500 text-slate-950 rounded-full transition-colors shrink-0"
                    aria-label={isPlaying ? 'Pause track' : 'Play track'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <div>
                    <h4 className="text-xs font-bold text-white">Chemical Cognition Theme</h4>
                    <p className="text-[10px] text-slate-400">
                      {isPlaying
                        ? `Playing · ${formatTime(currentTime)} / ${formatTime(trackDuration)}`
                        : isReady
                          ? `Ready · ${formatTime(trackDuration)} (${fileExtension.toUpperCase()})`
                          : 'Loading audio stream...'}
                    </p>
                  </div>
                </div>
                <a
                  href={audioUrl}
                  download={`bio-cognition-lab-track.${fileExtension}`}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{fileExtension.toUpperCase()}</span>
                </a>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="text-slate-300 hover:text-purple-400 transition-colors"
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const next = parseFloat(e.target.value);
                    setVolume(next);
                    if (next > 0 && isMuted) setIsMuted(false);
                  }}
                  aria-label="Volume"
                  className="w-full accent-purple-500"
                />
                <span className="text-[10px] font-mono text-slate-400 w-9 text-right">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>

              <audio
                ref={audioRef}
                src={audioUrl}
                preload="auto"
                loop
                controls
                onCanPlay={() => setIsReady(true)}
                onLoadedMetadata={(e) => setTrackDuration(e.currentTarget.duration)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onError={handleAudioError}
                className="w-full accent-purple-500"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
