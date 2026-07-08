/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Music, 
  Play, 
  Trash2, 
  X, 
  Volume2, 
  ListMusic, 
  SlidersHorizontal, 
  FileText, 
  Search, 
  Sparkles,
  Save,
  ArrowDownUp,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { Track } from '../types';
import { formatTime } from '../utils';
import FileLoader from './FileLoader';
import SpotifyTab from './SpotifyTab';

interface PlaylistProps {
  tracks: Track[];
  currentTrackIndex: number;
  isPlaying: boolean;
  onTrackSelect: (index: number) => void;
  onRemoveTrack: (index: number) => void;
  onClearPlaylist: () => void;
  onFilesSelected: (files: FileList | File[] | Track[]) => void;
  
  // New features
  currentTrack: Track | null;
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  eqPreset: string;
  onEqChange: (band: 'low' | 'mid' | 'high', value: number) => void;
  onApplyPreset: (presetName: string) => void;
  onApplySmartSequence?: (sequence: number[]) => void;
}

type TabType = 'canciones' | 'ecualizador' | 'letras' | 'dj-ia' | 'spotify';

export default function Playlist({
  tracks,
  currentTrackIndex,
  isPlaying,
  onTrackSelect,
  onRemoveTrack,
  onClearPlaylist,
  onFilesSelected,
  currentTrack,
  eqLow,
  eqMid,
  eqHigh,
  eqPreset,
  onEqChange,
  onApplyPreset,
  onApplySmartSequence
}: PlaylistProps) {
  const [activeTab, setActiveTab] = useState<TabType>('canciones');
  const [searchQuery, setSearchQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [isSavedGlow, setIsSavedGlow] = useState(false);

  // DJ IA Smart recommendation states
  const [moodPrompt, setMoodPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState<any>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [justSorted, setJustSorted] = useState(false);

  const handleGetRecommendations = async (overridePrompt?: string) => {
    setIsLoadingAi(true);
    setAiError(null);
    const finalPrompt = overridePrompt !== undefined ? overridePrompt : moodPrompt;
    
    try {
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracks: tracks.map((t, idx) => ({
            title: t.title,
            artist: t.artist,
            duration: t.duration || 180
          })),
          currentTrack: currentTrack ? { title: currentTrack.title, artist: currentTrack.artist } : null,
          moodPrompt: finalPrompt
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Error al obtener recomendaciones de la IA.");
      }

      const data = await response.json();
      setAiResponse(data);
    } catch (err: any) {
      console.error("DJ IA Error:", err);
      setAiError(err?.message || "Error al conectar con DJ IA.");
    } finally {
      setIsLoadingAi(false);
    }
  };

  // Filter tracks based on search query
  const filteredTracks = tracks.filter((track) =>
    track.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    track.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Sync lyrics notes from localStorage
  const notesKey = currentTrack ? `vibe_lyrics_${currentTrack.title}_${currentTrack.artist}` : '';

  useEffect(() => {
    if (notesKey) {
      const saved = localStorage.getItem(notesKey);
      setNotes(saved || '');
    } else {
      setNotes('');
    }
  }, [notesKey]);

  const handleNotesChange = (val: string) => {
    setNotes(val);
    if (notesKey) {
      localStorage.setItem(notesKey, val);
      // Brief feedback glow
      setIsSavedGlow(true);
      const timer = setTimeout(() => setIsSavedGlow(false), 800);
      return () => clearTimeout(timer);
    }
  };

  // Stagger variants for smooth, elegant entrance animations
  const listContainerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.03,
        delayChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10, scale: 0.98 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 24
      }
    },
    exit: {
      opacity: 0,
      x: -20,
      transition: { duration: 0.15 }
    }
  };

  return (
    <div
      id="playlist-panel"
      className="glass-panel w-full max-w-md p-6 flex flex-col justify-between h-[580px] relative overflow-hidden"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3" id="playlist-header">
        <div className="flex flex-col">
          <h3 className="font-syne font-bold text-lg text-white flex items-center gap-2" id="playlist-title">
            <Music className="w-5 h-5 text-[#a78bfa]" />
            Panel de Control
          </h3>
          <span className="font-sans text-[11px] text-white/35 uppercase tracking-wider mt-0.5" id="playlist-count">
            {tracks.length} {tracks.length === 1 ? 'Pista Cargada' : 'Pistas Cargadas'}
          </span>
        </div>

        {tracks.length > 0 && activeTab === 'canciones' && (
          <div className="flex items-center gap-2" id="playlist-header-actions">
            <FileLoader onFilesSelected={onFilesSelected} compact />
            <button
              onClick={onClearPlaylist}
              type="button"
              className="p-1.5 text-white/40 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/10 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
              title="Limpiar Playlist"
              id="playlist-clear-btn"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/5 my-3" id="playlist-tabs">
        <button
          onClick={() => setActiveTab('canciones')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-300 ${
            activeTab === 'canciones'
              ? 'bg-white/10 text-[#a78bfa] border border-white/5 shadow-sm font-semibold'
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.02] border border-transparent'
          }`}
          id="tab-btn-canciones"
        >
          <ListMusic className="w-3.5 h-3.5" />
          Canciones
        </button>
        <button
          onClick={() => setActiveTab('ecualizador')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-300 ${
            activeTab === 'ecualizador'
              ? 'bg-white/10 text-[#a78bfa] border border-white/5 shadow-sm font-semibold'
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.02] border border-transparent'
          }`}
          id="tab-btn-equalizer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Eq
        </button>
        <button
          onClick={() => setActiveTab('letras')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-300 ${
            activeTab === 'letras'
              ? 'bg-white/10 text-[#a78bfa] border border-white/5 shadow-sm font-semibold'
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.02] border border-transparent'
          }`}
          id="tab-btn-lyrics"
        >
          <FileText className="w-3.5 h-3.5" />
          Notas
        </button>
        <button
          onClick={() => setActiveTab('dj-ia')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-300 ${
            activeTab === 'dj-ia'
              ? 'bg-white/10 text-[#a78bfa] border border-white/5 shadow-sm font-semibold'
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.02] border border-transparent'
          }`}
          id="tab-btn-dj-ia"
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          DJ IA
        </button>
        <button
          onClick={() => setActiveTab('spotify')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-300 ${
            activeTab === 'spotify'
              ? 'bg-[#1db954]/15 text-[#1db954] border border-[#1db954]/25 shadow-sm font-semibold'
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.02] border border-transparent'
          }`}
          id="tab-btn-spotify"
        >
          <svg className="w-3 h-3 fill-current text-[#1db954]" viewBox="0 0 24 24">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.563.387-.857.207-2.35-1.438-5.305-1.764-8.788-.97-.336.075-.668-.135-.744-.47-.077-.336.135-.668.47-.743 3.825-.875 7.09-.5 9.712 1.102.294.18.385.563.207.857zm1.225-2.72c-.227.367-.707.487-1.074.26-2.69-1.652-6.785-2.13-9.957-1.166-.413.125-.845-.108-.97-.522-.125-.413.108-.844.522-.97 3.63-1.1 8.142-.573 11.22 1.32.367.224.487.707.26 1.074zm.105-2.82c-3.226-1.914-8.54-2.092-11.643-1.15-.494.15-1.01-.128-1.16-.622-.15-.494.128-1.01.622-1.16 3.585-1.087 9.45-.884 13.164 1.32.443.263.59.83.327 1.274-.263.443-.83.59-1.274.327z"/>
          </svg>
          Spotify
        </button>
      </div>

      {/* Tab Body Content */}
      <div className="flex-1 overflow-y-auto pr-1 -mr-2" id="playlist-tab-body">
        <AnimatePresence mode="wait">
          {/* TAB 1: SONGS LIST */}
          {activeTab === 'canciones' && (
            <motion.div
              key="tab-canciones"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col h-full gap-3"
              id="songs-tab-content"
            >
              {/* Search input bar */}
              {tracks.length > 0 && (
                <div className="relative flex items-center mb-1" id="search-bar-wrapper">
                  <Search className="w-4 h-4 text-white/30 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar canción o artista..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white/[0.02] hover:bg-white/[0.04] focus:bg-white/[0.06] border border-white/5 focus:border-[#a78bfa]/35 text-xs text-white placeholder-white/25 rounded-xl pl-10 pr-4 py-2.5 transition-all duration-300 focus:outline-none focus:ring-1 focus:ring-[#a78bfa]/20"
                    id="search-tracks-input"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 text-white/30 hover:text-white transition-colors"
                      id="search-clear-btn"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {tracks.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 mt-10" id="playlist-empty-state">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/5">
                    <Music className="w-6 h-6 text-white/20" />
                  </div>
                  <h5 className="font-syne font-semibold text-white/80 text-sm mb-1">Tu lista está vacía</h5>
                  <p className="font-sans text-xs text-white/30 max-w-[200px] leading-relaxed">
                    Usa el cargador de archivos de arriba o arrastra tus canciones aquí.
                  </p>
                </div>
              ) : filteredTracks.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 mt-10" id="playlist-no-search-results">
                  <h5 className="font-syne font-semibold text-white/60 text-sm mb-1">Sin resultados</h5>
                  <p className="font-sans text-xs text-white/30 leading-relaxed">
                    Ninguna pista coincide con "{searchQuery}"
                  </p>
                </div>
              ) : (
                <motion.div
                  variants={listContainerVariants}
                  initial="hidden"
                  animate="show"
                  className="flex flex-col gap-2"
                  id="playlist-items-container"
                >
                  <AnimatePresence mode="popLayout">
                    {filteredTracks.map((track) => {
                      // Find real index in original tracks array
                      const originalIndex = tracks.findIndex((t) => t.id === track.id);
                      const isActive = originalIndex === currentTrackIndex;

                      return (
                        <motion.div
                          key={track.id}
                          variants={itemVariants}
                          layoutId={`playlist-item-${track.id}`}
                          className={`group flex items-center justify-between p-3 rounded-xl border transition-all duration-300 relative ${
                            isActive
                              ? 'bg-white/10 border-[#a78bfa]/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.05),0_0_15px_rgba(167,139,250,0.1)] pl-4'
                              : 'bg-white/[0.02] hover:bg-white/5 border-white/5 hover:border-white/10'
                          }`}
                          style={{
                            borderLeftWidth: isActive ? '3px' : '1px',
                            borderLeftColor: isActive ? '#a78bfa' : undefined
                          }}
                          id={`track-row-${track.id}`}
                        >
                          <button
                            onClick={() => onTrackSelect(originalIndex)}
                            type="button"
                            className="flex-1 flex items-center gap-3 text-left focus-visible:outline-none"
                            id={`track-play-btn-${track.id}`}
                          >
                            <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-white/5 relative flex items-center justify-center border border-white/5">
                              {track.coverUrl ? (
                                <img
                                  src={track.coverUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div
                                  className="w-full h-full"
                                  style={{
                                    background: `linear-gradient(135deg, ${track.gradientFrom}, ${track.gradientTo})`
                                  }}
                                />
                              )}

                              {isActive && (
                                <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                  {isPlaying ? (
                                    <Volume2 className="w-4 h-4 text-[#a78bfa] animate-pulse" />
                                  ) : (
                                    <Play className="w-3.5 h-3.5 text-[#a78bfa] fill-[#a78bfa]" />
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] text-white/30">
                                  {String(originalIndex + 1).padStart(2, '0')}
                                </span>
                                <h4
                                  className={`font-sans font-medium text-sm truncate transition-colors ${
                                    isActive ? 'text-[#a78bfa]' : 'text-white'
                                  }`}
                                >
                                  {track.title}
                                </h4>
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {track.source === 'spotify' && (
                                  <span className="inline-flex items-center text-[8px] font-bold px-1 bg-[#1db954]/10 border border-[#1db954]/20 text-[#1db954] rounded tracking-wide font-mono scale-95 origin-left">
                                    SPOTIFY
                                  </span>
                                )}
                                <p className="font-sans text-xs text-white/40 truncate">
                                  {track.artist}
                                </p>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 pl-2">
                            <span className="font-mono text-xs text-white/30">
                              {formatTime(track.duration)}
                            </span>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveTrack(originalIndex);
                              }}
                              type="button"
                              className="opacity-0 group-hover:opacity-100 p-1 rounded-full text-white/40 hover:text-white hover:bg-white/10 transition-all duration-300 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/20"
                              title="Eliminar de la lista"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* TAB 2: BIQUAD EQUALIZER */}
          {activeTab === 'ecualizador' && (
            <motion.div
              key="tab-ecualizador"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col gap-5 p-1"
              id="equalizer-tab-content"
            >
              <div className="border border-white/5 bg-white/[0.01] rounded-2xl p-4 flex flex-col gap-3">
                <span className="font-syne font-bold text-xs text-white/50 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#a78bfa]" /> Presets de Audio
                </span>
                <div className="grid grid-cols-2 gap-2" id="eq-presets-grid">
                  {[
                    { id: 'flat', name: 'Plano (Flat)' },
                    { id: 'bass', name: 'Súper Graves' },
                    { id: 'vocal', name: 'Voz Clara' },
                    { id: 'electronic', name: 'Electrónica' },
                    { id: 'rock', name: 'Rock Clásico' }
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => onApplyPreset(preset.id)}
                      type="button"
                      className={`py-2 px-3 text-xs font-sans rounded-xl border text-center transition-all duration-300 ${
                        eqPreset === preset.id
                          ? 'bg-[#a78bfa]/15 border-[#a78bfa]/45 text-[#a78bfa] font-medium'
                          : 'bg-white/[0.01] border-white/5 text-white/60 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Slider controls with numerical dB display */}
              <div className="flex flex-col gap-4 border border-white/5 bg-white/[0.01] rounded-2xl p-4">
                <span className="font-syne font-bold text-xs text-white/50 uppercase tracking-wider">
                  Ecualización Manual
                </span>

                {/* LOWS BAND */}
                <div className="flex flex-col gap-1.5" id="eq-lows-section">
                  <div className="flex justify-between text-xs font-sans">
                    <span className="text-white/70">Graves (Sub-bass / 200Hz)</span>
                    <span className="font-mono text-[#a78bfa] font-medium">
                      {eqLow > 0 ? `+${eqLow}` : eqLow} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="1"
                    value={eqLow}
                    onChange={(e) => onEqChange('low', parseFloat(e.target.value))}
                    className="w-full accent-[#a78bfa] bg-white/10 h-1.5 rounded-lg cursor-pointer"
                  />
                </div>

                {/* MIDS BAND */}
                <div className="flex flex-col gap-1.5" id="eq-mids-section">
                  <div className="flex justify-between text-xs font-sans">
                    <span className="text-white/70">Medios (Vocals / 1kHz)</span>
                    <span className="font-mono text-[#a78bfa] font-medium">
                      {eqMid > 0 ? `+${eqMid}` : eqMid} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="1"
                    value={eqMid}
                    onChange={(e) => onEqChange('mid', parseFloat(e.target.value))}
                    className="w-full accent-[#a78bfa] bg-white/10 h-1.5 rounded-lg cursor-pointer"
                  />
                </div>

                {/* HIGHS BAND */}
                <div className="flex flex-col gap-1.5" id="eq-highs-section">
                  <div className="flex justify-between text-xs font-sans">
                    <span className="text-white/70">Agudos (Treble / 5kHz)</span>
                    <span className="font-mono text-[#a78bfa] font-medium">
                      {eqHigh > 0 ? `+${eqHigh}` : eqHigh} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="1"
                    value={eqHigh}
                    onChange={(e) => onEqChange('high', parseFloat(e.target.value))}
                    className="w-full accent-[#a78bfa] bg-white/10 h-1.5 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              <div className="text-[10px] text-white/30 font-sans text-center px-4 leading-relaxed">
                Este ecualizador utiliza filtros DSP de la API de Web Audio. Los cambios se aplican en tiempo real sin latencia.
              </div>
            </motion.div>
          )}

          {/* TAB 3: LYRICS / NOTES TRACKER */}
          {activeTab === 'letras' && (
            <motion.div
              key="tab-letras"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col h-full gap-3 p-1"
              id="lyrics-tab-content"
            >
              {currentTrack ? (
                <div className="flex flex-col flex-1 gap-2.5 h-full">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-sans text-white/35 tracking-wider">Pista Activa</span>
                      <h4 className="font-syne font-semibold text-xs text-[#a78bfa] truncate max-w-[280px]">
                        {currentTrack.title} · {currentTrack.artist}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1">
                      <Save className={`w-3.5 h-3.5 transition-colors duration-300 ${
                        isSavedGlow ? 'text-green-400 animate-bounce' : 'text-white/20'
                      }`} />
                      <span className={`text-[10px] font-sans transition-colors duration-300 ${
                        isSavedGlow ? 'text-green-400 font-medium' : 'text-white/20'
                      }`}>
                        {isSavedGlow ? 'Guardado' : 'Auto-guardado'}
                      </span>
                    </div>
                  </div>

                  <textarea
                    placeholder="Escribe o pega aquí la letra, acordes o notas de esta canción... Se guardará automáticamente para la próxima vez que la escuches."
                    value={notes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    className="flex-1 w-full bg-white/[0.015] hover:bg-white/[0.03] focus:bg-white/[0.04] border border-white/5 focus:border-[#a78bfa]/25 rounded-2xl p-4 text-xs font-sans text-white placeholder-white/20 resize-none h-[280px] focus:outline-none focus:ring-1 focus:ring-[#a78bfa]/10 leading-relaxed"
                    id="track-lyrics-textarea"
                  />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 mt-16" id="lyrics-empty-state">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/5">
                    <FileText className="w-6 h-6 text-white/20" />
                  </div>
                  <h5 className="font-syne font-semibold text-white/80 text-sm mb-1">Sin canción seleccionada</h5>
                  <p className="font-sans text-xs text-white/30 max-w-[200px] leading-relaxed">
                    Reproduce una pista para poder guardar notas o letras personalizadas para ella.
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 4: DJ IA - SMART RECOMMENDATIONS */}
          {activeTab === 'dj-ia' && (
            <motion.div
              key="tab-dj-ia"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col h-full gap-3 p-1 text-left"
              id="dj-ia-tab-content"
            >
              {/* Presets and custom text input */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-sans text-white/35 tracking-wider">
                    ¿Qué vibe buscas hoy?
                  </span>
                  {tracks.length === 0 && (
                    <span className="text-[9px] text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Carga música primero
                    </span>
                  )}
                </div>

                {/* Mood Tag presets */}
                <div className="flex flex-wrap gap-1.5" id="dj-ia-presets">
                  {[
                    { label: "Relax ☕", value: "Chill, Lofi, acústico y relajante para desconectar" },
                    { label: "Energía ⚡", value: "Ritmos enérgicos, tempo rápido, motivador y fiestero" },
                    { label: "Enfoque 📚", value: "Música instrumental, lofi beats de estudio, profunda concentración" },
                    { label: "Retro 🌌", value: "Vibras ochenteras, synthwave, rock clásico, nocturno nostálgico" }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => {
                        setMoodPrompt(preset.value);
                        handleGetRecommendations(preset.value);
                      }}
                      disabled={isLoadingAi || tracks.length === 0}
                      className="px-2 py-0.5 text-[10px] font-medium bg-white/[0.02] hover:bg-white/10 active:bg-white/15 border border-white/5 hover:border-white/10 text-white/70 hover:text-white rounded-full transition-all duration-300 disabled:opacity-40 disabled:pointer-events-none"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Custom search bar */}
                <div className="relative flex items-center gap-2" id="dj-ia-search-wrapper">
                  <div className="relative flex-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#a78bfa]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Escribe un mood o vibra..."
                      value={moodPrompt}
                      onChange={(e) => setMoodPrompt(e.target.value)}
                      disabled={isLoadingAi || tracks.length === 0}
                      className="w-full bg-white/[0.015] hover:bg-white/[0.03] focus:bg-white/[0.04] border border-white/5 focus:border-[#a78bfa]/35 text-xs text-white placeholder-white/20 rounded-xl pl-9 pr-3 py-1.5 transition-all duration-300 focus:outline-none focus:ring-1 focus:ring-[#a78bfa]/10 disabled:opacity-55"
                      id="dj-ia-prompt-input"
                    />
                  </div>
                  <button
                    onClick={() => handleGetRecommendations()}
                    disabled={isLoadingAi || tracks.length === 0}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed]/90 to-[#db2777]/90 hover:from-[#7c3aed] hover:to-[#db2777] active:scale-95 text-xs font-semibold text-white transition-all duration-300 flex items-center gap-1 shadow-[0_4px_12px_rgba(124,58,237,0.2)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                    id="dj-ia-generate-btn"
                  >
                    {isLoadingAi ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    DJ IA
                  </button>
                </div>
              </div>

              {/* Loader, Error, or Results view */}
              <div className="flex-1 overflow-y-auto mt-2 pr-0.5 h-[270px]" id="dj-ia-status-body">
                {isLoadingAi && (
                  <div className="flex flex-col items-center justify-center text-center py-12 gap-3" id="dj-ia-loading">
                    <div className="relative w-10 h-10">
                      <div className="absolute inset-0 rounded-full border-2 border-purple-500/10" />
                      <div className="absolute inset-0 rounded-full border-2 border-t-purple-500 animate-spin" />
                    </div>
                    <p className="font-syne font-semibold text-xs text-white/70">DJ IA analizando tu playlist...</p>
                    <p className="font-sans text-[10px] text-white/40 max-w-[220px]">Mezclando géneros, analizando tempos y prediciendo transiciones con Gemini 3.5 Flash.</p>
                  </div>
                )}

                {aiError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/15 rounded-xl flex items-start gap-2 text-xs text-red-300" id="dj-ia-error">
                    <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-1">
                      <span className="font-semibold">Ocurrió un error</span>
                      <p className="opacity-80 text-[11px] leading-relaxed">{aiError}</p>
                      <button
                        onClick={() => handleGetRecommendations()}
                        className="text-left font-bold text-red-400 hover:text-red-300 underline mt-1 text-[10px] w-fit"
                      >
                        Reintentar
                      </button>
                    </div>
                  </div>
                )}

                {!isLoadingAi && !aiError && !aiResponse && (
                  <div className="flex flex-col items-center justify-center text-center py-10 px-4" id="dj-ia-empty">
                    <div className="w-12 h-12 rounded-full bg-white/[0.02] flex items-center justify-center mb-3 border border-white/5 text-[#a78bfa]/40">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h5 className="font-syne font-semibold text-white/80 text-xs mb-1">Co-piloto DJ IA Activo</h5>
                    <p className="font-sans text-[11px] text-white/35 max-w-[240px] leading-relaxed">
                      {tracks.length === 0 
                        ? "Sube tus pistas locales (.mp3, .wav, etc.) en la pestaña anterior para que el DJ de IA analice su onda."
                        : "Selecciona una vibra rápida o escribe lo que sientas para generar análisis inteligentes y transiciones perfectas."}
                    </p>
                  </div>
                )}

                {!isLoadingAi && !aiError && aiResponse && (
                  <div className="flex flex-col gap-4 pb-2" id="dj-ia-results">
                    {/* Poetic Playlist Vibe Card */}
                    <div className="p-3.5 bg-gradient-to-br from-[#7c3aed]/10 to-[#db2777]/5 border border-white/5 rounded-2xl relative overflow-hidden" id="dj-ia-vibe-card">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-[#7c3aed] to-[#db2777] opacity-10 blur-xl rounded-full" />
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                        <span className="text-[10px] font-bold font-syne uppercase text-purple-400 tracking-wider">
                          Vibe de tu Set
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-white/85 leading-relaxed italic">
                        "{aiResponse.playlistVibe}"
                      </p>
                    </div>

                    {/* Smart Sequence Order button */}
                    {aiResponse.smartSequence && aiResponse.smartSequence.length === tracks.length && tracks.length > 1 && (
                      <div className="p-3 bg-white/[0.015] hover:bg-white/[0.025] border border-white/5 rounded-2xl flex items-center justify-between gap-3 transition-all" id="dj-ia-sequence-box">
                        <div className="flex flex-col text-left">
                          <span className="font-syne font-bold text-[10px] text-white/60 uppercase tracking-wider flex items-center gap-1">
                            <ArrowDownUp className="w-3 h-3 text-[#a78bfa]" /> Secuencia de Flujo Óptimo
                          </span>
                          <span className="font-sans text-[10px] text-white/30">
                            Rearregla la lista actual para transiciones perfectas.
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            if (onApplySmartSequence && aiResponse.smartSequence) {
                              onApplySmartSequence(aiResponse.smartSequence);
                              setJustSorted(true);
                              setTimeout(() => setJustSorted(false), 2500);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-[10px] font-semibold transition-all duration-300 ${
                            justSorted 
                              ? "bg-green-500/10 border-green-500/30 text-green-400"
                              : "bg-white/10 hover:bg-white/15 border-white/10 hover:border-[#a78bfa]/20 text-[#a78bfa]"
                          }`}
                        >
                          {justSorted ? "✓ ¡Ordenado!" : "Ordenar"}
                        </button>
                      </div>
                    )}

                    {/* External Recommendations list */}
                    <div className="flex flex-col gap-2" id="dj-ia-recommendations-list">
                      <span className="font-syne font-bold text-[10px] text-white/35 uppercase tracking-wider">
                        Canciones Sugeridas para Expandir tu Playlist
                      </span>

                      <div className="flex flex-col gap-2">
                        {aiResponse.recommendations?.map((rec: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all flex flex-col gap-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col text-left">
                                <span className="font-syne font-bold text-xs text-white leading-tight">
                                  {rec.title}
                                </span>
                                <span className="font-sans text-[10px] text-white/50">
                                  {rec.artist} • <span className="text-white/35">{rec.genre}</span>
                                </span>
                              </div>
                              <span className="px-2 py-0.5 text-[8px] font-bold bg-[#a78bfa]/10 border border-[#a78bfa]/20 text-[#a78bfa] rounded-full uppercase tracking-wider">
                                {rec.vibe}
                              </span>
                            </div>
                            <p className="font-sans text-[10px] text-white/50 leading-relaxed bg-black/10 p-2 rounded-lg border border-white/[0.02] text-left">
                              <span className="text-[#a78bfa] font-semibold">DJ IA:</span> {rec.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'spotify' && (
            <motion.div
              key="tab-spotify"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col h-full gap-3"
            >
              <SpotifyTab
                tracks={tracks}
                onAddTracks={onFilesSelected}
                currentTrack={currentTrack}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
