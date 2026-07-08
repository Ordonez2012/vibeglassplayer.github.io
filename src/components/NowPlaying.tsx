/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Volume1,
  Info,
  Music
} from 'lucide-react';
import { Track, RepeatMode } from '../types';
import { formatTime } from '../utils';
import AudioVisualizer from './AudioVisualizer';

interface NowPlayingProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffleMode: boolean;
  repeatMode: RepeatMode;
  analyser: AnalyserNode | null;
  onPlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
}

export default function NowPlaying({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffleMode,
  repeatMode,
  analyser,
  onPlayPause,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat
}: NowPlayingProps) {
  const [isHoveredVolume, setIsHoveredVolume] = useState(false);

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    onSeek(time);
  };

  const handleVolumeSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    onVolumeChange(vol);
  };

  const percent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Get volume icon based on level
  const getVolumeIcon = () => {
    if (isMuted || volume === 0) return <VolumeX className="w-5 h-5" />;
    if (volume < 0.4) return <Volume1 className="w-5 h-5" />;
    return <Volume2 className="w-5 h-5" />;
  };

  // Format repeat indicator label/icon
  const renderRepeatButton = () => {
    let icon = <Repeat className="w-5 h-5" />;
    let label = "";
    let active = false;

    if (repeatMode === 'one') {
      icon = <Repeat1 className="w-5 h-5" />;
      label = "1";
      active = true;
    } else if (repeatMode === 'all') {
      icon = <Repeat className="w-5 h-5" />;
      label = "A";
      active = true;
    }

    return (
      <button
        onClick={onToggleRepeat}
        type="button"
        className={`relative p-2.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]/50 ${
          active
            ? 'text-[#a78bfa] bg-white/5 shadow-[0_0_15px_rgba(167,139,250,0.25)] border border-[#a78bfa]/20'
            : 'text-white/40 hover:text-white/70 hover:bg-white/5'
        }`}
        title={`Modo de repetición: ${repeatMode === 'none' ? 'No repetir' : repeatMode === 'one' ? 'Repetir una' : 'Repetir todas'}`}
        id="control-repeat-btn"
      >
        {icon}
        {active && (
          <span className="absolute -top-0.5 -right-0.5 bg-gradient-to-r from-[#7c3aed] to-[#db2777] text-[8px] font-bold text-white px-1 rounded-full border border-[#060b14]">
            {label}
          </span>
        )}
      </button>
    );
  };

  if (!track) {
    return (
      <div
        id="now-playing-empty"
        className="glass-panel w-full max-w-md p-10 flex flex-col items-center justify-center text-center h-[520px]"
      >
        <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center border border-white/10 mb-6" id="empty-disc-wrapper">
          <svg
            className="w-10 h-10 text-white/20 animate-spin"
            style={{ animationDuration: '6s' }}
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>
        <h4 className="font-syne font-bold text-lg text-white mb-2" id="empty-playing-title">
          Sin Reproducción
        </h4>
        <p className="font-sans text-xs text-white/40 max-w-xs leading-relaxed" id="empty-playing-desc">
          Sube tus archivos de audio para comenzar. Una vez cargados, la carátula y el visualizador se activarán automáticamente.
        </p>
      </div>
    );
  }

  return (
    <div
      id="now-playing-active"
      className="glass-panel w-full max-w-md p-6 flex flex-col justify-between h-[560px] relative overflow-hidden"
    >
      {/* Background ambient glow matching current song's gradient */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none transition-all duration-700 blur-2xl z-0"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${track.gradientFrom}, ${track.gradientTo})`
        }}
        id="ambient-card-glow"
      />

      <div className="flex flex-col items-center z-10" id="card-header-art">
        {/* Subtitle / Tag */}
        <span className="font-sans text-[10px] tracking-[0.15em] font-medium text-white/35 uppercase mb-4" id="playing-tag">
          Ahora Reproduciendo
        </span>

        {/* Album Art Container with continuous rotation and fade-in transitions */}
        <div className="relative mb-6" id="album-art-wrapper">
          <AnimatePresence mode="wait">
            <motion.div
              key={track.id}
              initial={{ opacity: 0, scale: 0.93 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.93 }}
              transition={{ duration: 0.2 }}
              className="relative"
            >
              {/* Outer decorative ring */}
              <div className="absolute inset-[-6px] rounded-full bg-gradient-to-r from-white/10 to-transparent p-[1px] -z-10" />
              
              {/* Spinning album disc */}
              <div
                className={`w-48 h-48 rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.5)] overflow-hidden relative flex items-center justify-center border-2 border-white/10 ${
                  isPlaying ? 'animate-slow-spin' : ''
                }`}
                style={{
                  animationPlayState: isPlaying ? 'running' : 'paused'
                }}
                id="album-disc"
              >
                {track.coverUrl ? (
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    id="album-cover-img"
                  />
                ) : (
                  // Gradient Placeholder
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-4 text-center select-none"
                    style={{
                      background: `linear-gradient(135deg, ${track.gradientFrom}, ${track.gradientTo})`
                    }}
                    id="album-gradient-placeholder"
                  >
                    <Music className="w-12 h-12 text-white/70 mb-1 drop-shadow-md" />
                    <span className="font-syne font-bold text-[10px] uppercase tracking-wider text-white/80 max-w-[130px] line-clamp-1">
                      {track.album}
                    </span>
                  </div>
                )}

                {/* Central Vinyl Hole (Vinyl style) */}
                <div className="absolute w-8 h-8 rounded-full bg-[#060b14] border-4 border-white/20 flex items-center justify-center shadow-inner" id="vinyl-hole-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white/50" />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Text Details with horizontal slide transition */}
        <div className="text-center w-full px-4 mb-2 min-h-[58px]" id="song-info-wrapper">
          <AnimatePresence mode="wait">
            <motion.div
              key={track.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
            >
              <h2 className="font-syne font-bold text-xl text-white tracking-tight line-clamp-1 drop-shadow-sm mb-1" id="song-title">
                {track.title}
              </h2>
              <p className="font-sans text-sm text-white/55 font-medium line-clamp-1" id="song-artist">
                {track.artist}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex flex-col gap-4 w-full z-10" id="card-controls-visualizer">
        {/* Subtle Interactive Audio Visualizer */}
        <div className="w-full h-10 px-4 flex items-center justify-center bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden" id="card-visualizer-wrapper">
          <AudioVisualizer
            analyser={analyser}
            isPlaying={isPlaying}
            fromColor={track.gradientFrom}
            toColor={track.gradientTo}
          />
        </div>

        {/* Progress Bar & Durations */}
        <div className="w-full px-2" id="progress-wrapper">
          <div className="relative flex items-center group mb-2" id="progress-bar-container">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={handleProgressChange}
              className="w-full h-1.5 bg-white/10 hover:bg-white/15 rounded-full appearance-none cursor-pointer focus-visible:outline-none transition-colors"
              id="playback-progress"
              style={{
                background: `linear-gradient(to right, ${track.gradientFrom} 0%, ${track.gradientTo} ${percent}%, rgba(255, 255, 255, 0.1) ${percent}%, rgba(255, 255, 255, 0.1) 100%)`
              }}
            />
          </div>
          <div className="flex justify-between items-center text-[11px] font-sans font-light text-white/40 tracking-wider" id="progress-time-labels">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls Buttons */}
        <div className="flex justify-between items-center px-4" id="playback-buttons-wrapper">
          {/* Shuffle Mode Toggle */}
          <button
            onClick={onToggleShuffle}
            type="button"
            className={`p-2.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]/50 ${
              shuffleMode
                ? 'text-[#a78bfa] bg-white/5 shadow-[0_0_15px_rgba(167,139,250,0.25)] border border-[#a78bfa]/20'
                : 'text-white/40 hover:text-white/70 hover:bg-white/5'
            }`}
            title="Activar Aleatorio"
            id="control-shuffle-btn"
          >
            <Shuffle className="w-5 h-5" />
          </button>

          {/* Previous Button */}
          <button
            onClick={onPrev}
            type="button"
            className="p-2.5 rounded-full text-white/75 hover:text-white hover:bg-white/5 active:scale-90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            title="Pista Anterior"
            id="control-prev-btn"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          {/* Large Play/Pause Button with Motion Pulse */}
          <motion.button
            whileTap={{ scale: 0.92 }}
            whileHover={{ scale: 1.05 }}
            onClick={onPlayPause}
            type="button"
            className="w-14 h-14 rounded-full bg-gradient-to-r from-[#7c3aed] to-[#db2777] text-white flex items-center justify-center shadow-[0_4px_18px_rgba(124,58,237,0.4)] hover:shadow-[0_4px_28px_rgba(124,58,237,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/50 cursor-pointer"
            title={isPlaying ? "Pausar" : "Reproducir"}
            id="control-play-pause-btn"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-white stroke-white" />
            ) : (
              <Play className="w-6 h-6 fill-white stroke-white translate-x-0.5" />
            )}
          </motion.button>

          {/* Next Button */}
          <button
            onClick={onNext}
            type="button"
            className="p-2.5 rounded-full text-white/75 hover:text-white hover:bg-white/5 active:scale-90 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            title="Siguiente Pista"
            id="control-next-btn"
          >
            <SkipForward className="w-5 h-5" />
          </button>

          {/* Repeat Mode Toggle */}
          {renderRepeatButton()}
        </div>

        {/* Volume & Info Bar */}
        <div className="flex items-center justify-between gap-4 border-t border-white/5 pt-4 px-2" id="bottom-volume-row">
          <div
            className="flex items-center gap-2 group transition-all duration-300 relative"
            onMouseEnter={() => setIsHoveredVolume(true)}
            onMouseLeave={() => setIsHoveredVolume(false)}
            id="volume-control-wrapper"
          >
            <button
              onClick={onToggleMute}
              type="button"
              className="text-white/50 hover:text-white/90 p-1.5 hover:bg-white/5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]/50"
              title={isMuted ? "Activar sonido" : "Silenciar"}
              id="volume-mute-toggle"
            >
              {getVolumeIcon()}
            </button>
            
            <div
              className={`flex items-center overflow-hidden transition-all duration-300 ${
                isHoveredVolume ? 'w-24 opacity-100' : 'w-0 opacity-0 pointer-events-none md:w-20 md:opacity-100 md:pointer-events-auto'
              }`}
              id="volume-slider-slider-container"
            >
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeSliderChange}
                className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer focus-visible:outline-none accent-[#a78bfa]"
                title="Volumen"
                id="volume-range-slider"
                style={{
                  background: `linear-gradient(to right, #a78bfa 0%, #a78bfa ${(isMuted ? 0 : volume) * 100}%, rgba(255, 255, 255, 0.1) ${(isMuted ? 0 : volume) * 100}%, rgba(255, 255, 255, 0.1) 100%)`
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 text-[10px] text-white/35 font-light max-w-[200px]" id="info-shortcuts">
            <Info className="w-3 h-3 flex-shrink-0" />
            <span className="line-clamp-1">Teclas: Espacio, Flechas (← → ↓ ↑), N, P</span>
          </div>
        </div>
      </div>
    </div>
  );
}
