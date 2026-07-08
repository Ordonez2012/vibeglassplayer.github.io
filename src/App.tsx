/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Music, Disc, Loader2, Key } from 'lucide-react';
import { Track, RepeatMode } from './types';
import { readMetadata, generateGradientColors } from './utils';
import FileLoader from './components/FileLoader';
import NowPlaying from './components/NowPlaying';
import Playlist from './components/Playlist';

export default function App() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.75);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [shuffleMode, setShuffleMode] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Equalizer States
  const [eqLow, setEqLow] = useState<number>(0); // -12 to 12
  const [eqMid, setEqMid] = useState<number>(0);  // -12 to 12
  const [eqHigh, setEqHigh] = useState<number>(0); // -12 to 12
  const [eqPreset, setEqPreset] = useState<string>('flat');

  // Audio Context & Nodes
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  // DOM element references
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const savedIndexRef = useRef<number | null>(null);
  const playingTrackIdRef = useRef<string | null>(null);

  // Equalizer Nodes Refs
  const lowFilterRef = useRef<BiquadFilterNode | null>(null);
  const midFilterRef = useRef<BiquadFilterNode | null>(null);
  const highFilterRef = useRef<BiquadFilterNode | null>(null);

  // Decorative Background Orbs Refs
  const orb1Ref = useRef<HTMLDivElement | null>(null);
  const orb2Ref = useRef<HTMLDivElement | null>(null);
  const orb3Ref = useRef<HTMLDivElement | null>(null);

  // Initialize volume and index from localStorage
  useEffect(() => {
    const savedVolume = localStorage.getItem('music_player_volume');
    if (savedVolume !== null) {
      const vol = parseFloat(savedVolume);
      setVolume(vol);
      if (audioRef.current) {
        audioRef.current.volume = vol;
      }
    }

    const savedIndex = localStorage.getItem('music_player_track_index');
    if (savedIndex !== null) {
      const idx = parseInt(savedIndex, 10);
      savedIndexRef.current = idx;
    }

    // Load EQ Preset if saved
    const savedPreset = localStorage.getItem('music_player_eq_preset');
    if (savedPreset) {
      setEqPreset(savedPreset);
      const savedLow = localStorage.getItem('music_player_eq_low');
      const savedMid = localStorage.getItem('music_player_eq_mid');
      const savedHigh = localStorage.getItem('music_player_eq_high');
      if (savedLow) setEqLow(parseFloat(savedLow));
      if (savedMid) setEqMid(parseFloat(savedMid));
      if (savedHigh) setEqHigh(parseFloat(savedHigh));
    }
  }, []);

  // Sync track index persistence
  useEffect(() => {
    if (currentTrackIndex >= 0) {
      localStorage.setItem('music_player_track_index', currentTrackIndex.toString());
    }
  }, [currentTrackIndex]);

  // Handle manual EQ Band Adjustments
  const handleEqChange = (band: 'low' | 'mid' | 'high', val: number) => {
    setEqPreset('custom');
    localStorage.setItem('music_player_eq_preset', 'custom');
    if (band === 'low') {
      setEqLow(val);
      localStorage.setItem('music_player_eq_low', val.toString());
      if (lowFilterRef.current) lowFilterRef.current.gain.value = val;
    } else if (band === 'mid') {
      setEqMid(val);
      localStorage.setItem('music_player_eq_mid', val.toString());
      if (midFilterRef.current) midFilterRef.current.gain.value = val;
    } else if (band === 'high') {
      setEqHigh(val);
      localStorage.setItem('music_player_eq_high', val.toString());
      if (highFilterRef.current) highFilterRef.current.gain.value = val;
    }
  };

  // Handle EQ Presets selection
  const handleApplyPreset = (presetName: string) => {
    setEqPreset(presetName);
    localStorage.setItem('music_player_eq_preset', presetName);
    let low = 0, mid = 0, high = 0;

    switch (presetName) {
      case 'flat':
        low = 0; mid = 0; high = 0;
        break;
      case 'bass':
        low = 8; mid = 1; high = -2;
        break;
      case 'vocal':
        low = -3; mid = 6; high = 2;
        break;
      case 'electronic':
        low = 6; mid = -1; high = 5;
        break;
      case 'rock':
        low = 4; mid = 2; high = 3;
        break;
      default:
        break;
    }

    setEqLow(low);
    setEqMid(mid);
    setEqHigh(high);
    localStorage.setItem('music_player_eq_low', low.toString());
    localStorage.setItem('music_player_eq_mid', mid.toString());
    localStorage.setItem('music_player_eq_high', high.toString());

    if (lowFilterRef.current) lowFilterRef.current.gain.value = low;
    if (midFilterRef.current) midFilterRef.current.gain.value = mid;
    if (highFilterRef.current) highFilterRef.current.gain.value = high;
  };

  // Sync background orbs pulsate dynamically with the audio frequencies (Web Audio API)
  useEffect(() => {
    if (!analyser || !isPlaying) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let animationId: number;

    const updateOrbs = () => {
      analyser.getByteFrequencyData(dataArray);

      // Bass is roughly index 0 to 4 (deepest frequencies)
      let bassSum = 0;
      for (let i = 0; i < 5; i++) {
        bassSum += dataArray[i];
      }
      const bassAvg = bassSum / 5;

      // Treble is mid-high range, say index 15 to 30
      let trebleSum = 0;
      for (let i = 15; i < 30; i++) {
        trebleSum += dataArray[i];
      }
      const trebleAvg = trebleSum / 15;

      // Map to scale and opacity with conservative bounds for neat design
      const bassScale = 1 + (bassAvg / 255) * 0.18; // Subtle scale up to 1.18
      const bassOpacity = 0.25 + (bassAvg / 255) * 0.15; // Glow opacity

      const trebleScale = 1 + (trebleAvg / 255) * 0.15;
      const trebleOpacity = 0.20 + (trebleAvg / 255) * 0.15;

      if (orb1Ref.current) {
        orb1Ref.current.style.transform = `scale(${bassScale})`;
        orb1Ref.current.style.opacity = `${bassOpacity}`;
      }
      if (orb2Ref.current) {
        orb2Ref.current.style.transform = `scale(${trebleScale})`;
        orb2Ref.current.style.opacity = `${trebleOpacity}`;
      }
      if (orb3Ref.current) {
        const midScale = 1 + ((bassAvg + trebleAvg) / 510) * 0.12;
        orb3Ref.current.style.transform = `scale(${midScale})`;
      }

      animationId = requestAnimationFrame(updateOrbs);
    };

    updateOrbs();
    return () => {
      cancelAnimationFrame(animationId);
      // Reset smoothly to default layouts on pause
      if (orb1Ref.current) {
        orb1Ref.current.style.transform = 'scale(1)';
        orb1Ref.current.style.opacity = '0.25';
      }
      if (orb2Ref.current) {
        orb2Ref.current.style.transform = 'scale(1)';
        orb2Ref.current.style.opacity = '0.20';
      }
      if (orb3Ref.current) {
        orb3Ref.current.style.transform = 'scale(1)';
      }
    };
  }, [analyser, isPlaying]);

  // Lazy initialize Web Audio context (must be triggered by a user gesture)
  const initAudioContext = () => {
    if (audioContextRef.current) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      
      const analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 128; // Standard elegant bars resolution

      const audioEl = audioRef.current;
      if (audioEl) {
        const source = ctx.createMediaElementSource(audioEl);

        // BiquadFilters Setup
        const lowFilter = ctx.createBiquadFilter();
        lowFilter.type = 'lowshelf';
        lowFilter.frequency.value = 200; // 200 Hz crossover
        lowFilter.gain.value = eqLow;

        const midFilter = ctx.createBiquadFilter();
        midFilter.type = 'peaking';
        midFilter.frequency.value = 1000; // 1 kHz peaking
        midFilter.Q.value = 1.0;
        midFilter.gain.value = eqMid;

        const highFilter = ctx.createBiquadFilter();
        highFilter.type = 'highshelf';
        highFilter.frequency.value = 5000; // 5 kHz crossover
        highFilter.gain.value = eqHigh;

        // Chain nodes: Source -> Bass filter -> Mid filter -> Treble filter -> Analyser -> Speakers
        source.connect(lowFilter);
        lowFilter.connect(midFilter);
        midFilter.connect(highFilter);
        highFilter.connect(analyserNode);
        analyserNode.connect(ctx.destination);

        audioContextRef.current = ctx;
        analyserRef.current = analyserNode;
        sourceRef.current = source;
        lowFilterRef.current = lowFilter;
        midFilterRef.current = midFilter;
        highFilterRef.current = highFilter;
        
        setAnalyser(analyserNode);
      }
    } catch (err) {
      console.warn("Could not instantiate AudioContext (safely degraded):", err);
    }
  };

  // Change tracks inside audio tag
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentTrackIndex >= 0 && currentTrackIndex < tracks.length) {
      const track = tracks[currentTrackIndex];
      
      // ONLY load and change source if the track ID is actually different!
      if (playingTrackIdRef.current !== track.id) {
        playingTrackIdRef.current = track.id;
        audio.src = track.url;
        audio.load();

        if (isPlaying) {
          audio.play().catch((err) => {
            console.log("Playback was prevented by browser. Resuming on user gesture.", err);
            setIsPlaying(false);
          });
        } else {
          setCurrentTime(0);
          setDuration(track.duration || 0);
        }
      }
    } else {
      playingTrackIdRef.current = null;
      audio.removeAttribute('src');
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
    }
  }, [currentTrackIndex, tracks]);

  // Handle track select from playlist
  const handleTrackSelect = (index: number) => {
    setCurrentTrackIndex(index);
    setIsPlaying(true);

    initAudioContext();
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  // Handle Play/Pause
  const handlePlayPause = () => {
    if (tracks.length === 0) return;

    initAudioContext();
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => console.log("Play failed:", err));
    }
  };

  // Skip Tracks Forward
  const handleNext = () => {
    if (tracks.length === 0) return;

    if (shuffleMode && tracks.length > 1) {
      let nextIdx = currentTrackIndex;
      while (nextIdx === currentTrackIndex) {
        nextIdx = Math.floor(Math.random() * tracks.length);
      }
      setCurrentTrackIndex(nextIdx);
      setIsPlaying(true);
    } else {
      const nextIdx = (currentTrackIndex + 1) % tracks.length;
      setCurrentTrackIndex(nextIdx);
      setIsPlaying(true);
    }
  };

  // Skip Tracks Backward
  const handlePrev = () => {
    if (tracks.length === 0) return;

    if (currentTime > 3) {
      handleSeek(0);
    } else {
      const prevIdx = (currentTrackIndex - 1 + tracks.length) % tracks.length;
      setCurrentTrackIndex(prevIdx);
      setIsPlaying(true);
    }
  };

  // Audio elements synchronization listeners
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      setDuration(audioDuration);

      // Cache duration inside tracks array
      if (currentTrackIndex >= 0 && tracks[currentTrackIndex]?.duration === 0) {
        setTracks((prev) => {
          const list = [...prev];
          list[currentTrackIndex] = {
            ...list[currentTrackIndex],
            duration: audioDuration
          };
          return list;
        });
      }
    }
  };

  const handleAudioEnded = () => {
    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(err => console.log(err));
      }
    } else if (repeatMode === 'all') {
      handleNext();
    } else {
      // RepeatMode === 'none'
      const isLast = currentTrackIndex === tracks.length - 1;
      if (!isLast) {
        handleNext();
      } else {
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const seekOffset = (offset: number) => {
    if (audioRef.current) {
      const newTime = Math.max(0, Math.min(duration, audioRef.current.currentTime + offset));
      handleSeek(newTime);
    }
  };

  const handleVolumeChange = (vol: number) => {
    const clampedVol = Math.max(0, Math.min(1, vol));
    setVolume(clampedVol);
    setIsMuted(clampedVol === 0);
    if (audioRef.current) {
      audioRef.current.volume = clampedVol;
      audioRef.current.muted = clampedVol === 0;
    }
    localStorage.setItem('music_player_volume', clampedVol.toString());
  };

  const adjustVolume = (delta: number) => {
    handleVolumeChange(volume + delta);
  };

  const handleToggleMute = () => {
    if (audioRef.current) {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      audioRef.current.muted = nextMute;
    }
  };

  const handleToggleShuffle = () => {
    setShuffleMode((prev) => !prev);
  };

  const handleToggleRepeat = () => {
    setRepeatMode((prev) => {
      if (prev === 'none') return 'all';
      if (prev === 'all') return 'one';
      return 'none';
    });
  };

  // Keyboard Shortcuts Hook
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        // Prevent blocking basic range sliders accessibility keys
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          handlePlayPause();
          break;
        case 'arrowleft':
          e.preventDefault();
          seekOffset(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          seekOffset(5);
          break;
        case 'arrowup':
          e.preventDefault();
          adjustVolume(0.05);
          break;
        case 'arrowdown':
          e.preventDefault();
          adjustVolume(-0.05);
          break;
        case 'n':
          e.preventDefault();
          handleNext();
          break;
        case 'p':
          e.preventDefault();
          handlePrev();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [tracks, currentTrackIndex, isPlaying, volume, isMuted, shuffleMode, repeatMode, duration]);

  // Handle files upload (supports local files and pre-parsed Spotify track structures)
  const handleFilesSelected = async (selectedFiles: FileList | File[] | Track[]) => {
    setIsProcessing(true);
    
    // Cast appropriately to resolve overload matches and type checking warnings
    const items = (Array.isArray(selectedFiles) 
      ? selectedFiles 
      : Array.from(selectedFiles)) as any[];
      
    const parsedTracks: Track[] = [];

    // Check if the items are already parsed tracks
    const isAlreadyTracks = items.length > 0 && ('title' in items[0] && 'artist' in items[0]);

    if (isAlreadyTracks) {
      parsedTracks.push(...(items as Track[]));
    } else {
      const fileArray = items as File[];
      for (const file of fileArray) {
        try {
          const meta = await readMetadata(file);
          const { from, to } = generateGradientColors(meta.title);
          const id = Math.random().toString(36).substring(2, 11) + Date.now().toString(36);

          parsedTracks.push({
            id,
            file,
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            coverUrl: meta.coverUrl,
            duration: 0, // Resolved live when loaded
            url: URL.createObjectURL(file),
            gradientFrom: from,
            gradientTo: to,
            source: 'local'
          });
        } catch (e) {
          console.error("Failed to read tags on file:", file.name, e);
        }
      }
    }

    if (parsedTracks.length > 0) {
      setTracks((prev) => {
        const updated = [...prev, ...parsedTracks];

        // If list was empty, load the first song (respecting saved index from last session if valid)
        if (prev.length === 0) {
          const savedIdx = savedIndexRef.current;
          const targetIndex =
            savedIdx !== null && savedIdx >= 0 && savedIdx < updated.length ? savedIdx : 0;
          setCurrentTrackIndex(targetIndex);
          savedIndexRef.current = null; // Clear ref
        }
        return updated;
      });
    }
    setIsProcessing(false);
  };

  // Clear Playlist
  const handleClearPlaylist = () => {
    // Revoke object URLs to avoid memory leaks
    tracks.forEach((track) => {
      if (track.source !== 'spotify') {
        URL.revokeObjectURL(track.url);
      }
    });
    setTracks([]);
    setCurrentTrackIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  // Remove individual track
  const handleRemoveTrack = (index: number) => {
    const trackToRemove = tracks[index];
    if (trackToRemove && trackToRemove.source !== 'spotify') {
      URL.revokeObjectURL(trackToRemove.url);
    }

    const updatedTracks = tracks.filter((_, idx) => idx !== index);
    setTracks(updatedTracks);

    if (updatedTracks.length === 0) {
      setCurrentTrackIndex(-1);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    } else if (index === currentTrackIndex) {
      // If we removed the currently playing track, play next wrap around
      const nextIndex = index % updatedTracks.length;
      setCurrentTrackIndex(nextIndex);
    } else if (index < currentTrackIndex) {
      // Shift active index back
      setCurrentTrackIndex((prev) => prev - 1);
    }
  };

  // Rearrange the loaded playlist seamlessly based on AI sequence mapping
  const handleApplySmartSequence = (sequence: number[]) => {
    if (sequence.length !== tracks.length) return;
    
    // Track ID currently playing
    const currentTrackId = currentTrackIndex >= 0 ? tracks[currentTrackIndex]?.id : null;
    
    // Rearrange tracks
    const rearranged = sequence.map((originalIndex) => tracks[originalIndex]);
    
    // Find new current index
    let newIndex = -1;
    if (currentTrackId) {
      newIndex = rearranged.findIndex((t) => t.id === currentTrackId);
    }
    
    setTracks(rearranged);
    if (newIndex !== -1) {
      setCurrentTrackIndex(newIndex);
    } else if (rearranged.length > 0) {
      setCurrentTrackIndex(0);
    }
  };

  const currentTrack = currentTrackIndex >= 0 ? tracks[currentTrackIndex] : null;

  return (
    <div className="min-h-screen bg-[#060b14] relative overflow-hidden flex flex-col items-center justify-center p-4 md:p-8 text-white font-sans selection:bg-[#a78bfa]/30" id="main-music-player-root">
      {/* Background neon elements */}
      <div ref={orb1Ref} className="absolute top-[-150px] left-[-150px] w-[500px] h-[500px] rounded-full bg-[#7c3aed] opacity-25 blur-[100px] pointer-events-none z-0 transition-all duration-100 ease-out" id="bg-orb-1" />
      <div ref={orb2Ref} className="absolute bottom-[-150px] right-[-150px] w-[400px] h-[400px] rounded-full bg-[#db2777] opacity-20 blur-[100px] pointer-events-none z-0 transition-all duration-100 ease-out" id="bg-orb-2" />
      <div ref={orb3Ref} className="absolute top-[35%] right-[15%] w-[350px] h-[350px] rounded-full bg-[#2563eb] opacity-15 blur-[90px] pointer-events-none z-0 transition-all duration-100 ease-out" id="bg-orb-3" />

      {/* Embedded HTML5 Audio Tag */}
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleAudioEnded}
        id="native-audio-player"
      />

      {/* Main Glass Panel Interface */}
      <div className="w-full max-w-5xl flex flex-col items-center justify-center z-10" id="player-content-wrapper">
        
        {/* Loader backdrop for processing multiple tracks */}
        <AnimatePresence>
          {isProcessing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center gap-3"
              id="processing-loader-overlay"
            >
              <Loader2 className="w-10 h-10 text-[#a78bfa] animate-spin" />
              <p className="font-syne font-bold text-lg text-white">Analizando Archivos...</p>
              <p className="font-sans text-xs text-white/50">Extrayendo carátulas e información ID3 de las pistas</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Brand/App Title Header */}
        <div className="text-center mb-8 flex flex-col items-center" id="brand-header">
          <div className="flex items-center gap-2 mb-2" id="brand-title-row">
            <Disc className="w-6 h-6 text-[#a78bfa] animate-spin" style={{ animationDuration: isPlaying ? '3s' : '15s' }} />
            <h1 className="font-syne font-extrabold text-2xl tracking-tight uppercase bg-gradient-to-r from-white via-white/90 to-white/65 bg-clip-text text-transparent">
              VibeGlass Player
            </h1>
          </div>
          <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-white/35">
            Estética Glassmorphic · Audio Local Seguro
          </p>
        </div>

        <div className="w-full flex flex-col items-center" id="layout-view-container">
          {tracks.length === 0 ? (
            // Immersive dropzone when playlist is fully empty
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full flex justify-center py-6"
            >
              <FileLoader onFilesSelected={handleFilesSelected} />
            </motion.div>
          ) : (
            // Beautiful Dual-panel adaptive grid layout when tracks are loaded
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 justify-items-center items-center"
              id="dual-panel-grid"
            >
              {/* NOW PLAYING COLUMN */}
              <NowPlaying
                track={currentTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                shuffleMode={shuffleMode}
                repeatMode={repeatMode}
                analyser={analyser}
                onPlayPause={handlePlayPause}
                onNext={handleNext}
                onPrev={handlePrev}
                onSeek={handleSeek}
                onVolumeChange={handleVolumeChange}
                onToggleMute={handleToggleMute}
                onToggleShuffle={handleToggleShuffle}
                onToggleRepeat={handleToggleRepeat}
              />

              {/* PLAYLIST PANEL COLUMN */}
              <Playlist
                tracks={tracks}
                currentTrackIndex={currentTrackIndex}
                isPlaying={isPlaying}
                onTrackSelect={handleTrackSelect}
                onRemoveTrack={handleRemoveTrack}
                onClearPlaylist={handleClearPlaylist}
                onFilesSelected={handleFilesSelected}
                currentTrack={currentTrack}
                eqLow={eqLow}
                eqMid={eqMid}
                eqHigh={eqHigh}
                eqPreset={eqPreset}
                onEqChange={handleEqChange}
                onApplyPreset={handleApplyPreset}
                onApplySmartSequence={handleApplySmartSequence}
              />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
