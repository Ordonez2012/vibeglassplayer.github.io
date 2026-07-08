import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Plus, 
  RefreshCw, 
  AlertTriangle, 
  User, 
  ExternalLink, 
  LogOut, 
  Share2, 
  ListMusic, 
  Sparkles,
  Check,
  Disc,
  ArrowRight,
  Globe,
  Lock,
  Music4
} from 'lucide-react';
import { Track } from '../types';
import { formatTime } from '../utils';

interface SpotifyTabProps {
  tracks: Track[];
  onAddTracks: (newTracks: Track[]) => void;
  currentTrack: Track | null;
}

type SpotifySubTab = 'buscar' | 'playlists' | 'top' | 'exportar';

export default function SpotifyTab({ tracks, onAddTracks, currentTrack }: SpotifyTabProps) {
  const [spotifyStatus, setSpotifyStatus] = useState<{ authenticated: boolean; clientSecretConfigured: boolean; clientId: string } | null>(null);
  const [spotifyUser, setSpotifyUser] = useState<any | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<SpotifySubTab>('buscar');
  
  // Loading & error states
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Tab states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<any | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<any[]>([]);
  const [loadingPlaylistTracks, setLoadingPlaylistTracks] = useState(false);
  
  const [topTracks, setTopTracks] = useState<any[]>([]);
  
  // Export states
  const [exportName, setExportName] = useState('Mi Mezcla VibeGlass');
  const [exportDesc, setExportDesc] = useState('Creada con la inteligencia de VibeGlass DJ IA');
  const [exportIsPublic, setExportIsPublic] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [exportedInfo, setExportedInfo] = useState<{ name: string; url: string } | null>(null);
  
  // Tracking added tracks briefly for checkmark feedback
  const [addedTrackIds, setAddedTrackIds] = useState<Record<string, boolean>>({});

  // Fetch initial Spotify connection status
  const checkSpotifyStatus = async () => {
    try {
      const res = await fetch("/api/spotify/status");
      if (res.ok) {
        const data = await res.json();
        setSpotifyStatus(data);
        if (data.authenticated) {
          fetchProfile();
        } else {
          setSpotifyUser(null);
        }
      }
    } catch (err) {
      console.error("Error checking Spotify status:", err);
    }
  };

  useEffect(() => {
    checkSpotifyStatus();
    
    // Listen for cross-window messages from the login popup (SameSite/Iframe OAuth flow)
    const handleOAuthMessage = (event: MessageEvent) => {
      // Validate origins to match applet location
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        checkSpotifyStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setError(event.data.error || "Ocurrió un error en el inicio de sesión.");
      }
    };
    
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, []);

  const handleConnect = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/spotify/auth-url");
      if (!res.ok) throw new Error("No se pudo obtener la URL de autenticación.");
      const data = await res.json();
      
      // Open login popup centered beautifully
      const width = 560;
      const height = 660;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      
      window.open(
        data.url,
        "Spotify Connection",
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
    } catch (err: any) {
      setError(err?.message || "Error al conectar.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await fetch("/api/spotify/logout", { method: "POST" });
      setSpotifyStatus(prev => prev ? { ...prev, authenticated: false } : null);
      setSpotifyUser(null);
      setSearchResults([]);
      setPlaylists([]);
      setTopTracks([]);
      setSelectedPlaylist(null);
    } catch (err) {
      console.error("Error logging out:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/spotify/me");
      if (res.ok) {
        const data = await res.json();
        setSpotifyUser(data);
        // Load initial data
        fetchPlaylists();
        fetchTopTracks();
      } else if (res.status === 401) {
        setSpotifyStatus(prev => prev ? { ...prev, authenticated: false } : null);
        setSpotifyUser(null);
      }
    } catch (err) {
      console.error("Error fetching Spotify profile:", err);
    }
  };

  const fetchPlaylists = async () => {
    try {
      const res = await fetch("/api/spotify/playlists");
      if (res.ok) {
        const data = await res.json();
        setPlaylists(data.items || []);
      }
    } catch (err) {
      console.error("Error fetching playlists:", err);
    }
  };

  const fetchTopTracks = async () => {
    try {
      const res = await fetch("/api/spotify/top-tracks");
      if (res.ok) {
        const data = await res.json();
        setTopTracks(data.items || []);
      }
    } catch (err) {
      console.error("Error fetching top tracks:", err);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.tracks?.items || []);
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.error || "Error al buscar canciones.");
      }
    } catch (err) {
      setError("Error de conexión al buscar.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewPlaylist = async (playlist: any) => {
    setSelectedPlaylist(playlist);
    setPlaylistTracks([]);
    setLoadingPlaylistTracks(true);
    try {
      const res = await fetch(`/api/spotify/playlists/${playlist.id}/tracks`);
      if (res.ok) {
        const data = await res.json();
        setPlaylistTracks(data.items || []);
      }
    } catch (err) {
      console.error("Error loading playlist tracks:", err);
    } finally {
      setLoadingPlaylistTracks(false);
    }
  };

  // Convert raw Spotify track to VibeGlass Track structure
  const mapSpotifyTrackToPlayer = (t: any): Track => {
    const coverUrl = t.album?.images?.[1]?.url || t.album?.images?.[0]?.url || null;
    const gradients = [
      { from: '#1db954', to: '#191414' },
      { from: '#22c55e', to: '#052e16' },
      { from: '#10b981', to: '#064e3b' }
    ];
    const randomGradient = gradients[Math.floor(Math.random() * gradients.length)];
    
    // Extract Spotify ID to ensure we can identify it later
    const spotifyId = t.id;

    return {
      id: `spotify-${spotifyId}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title: t.name,
      artist: t.artists?.map((a: any) => a.name).join(", ") || "Artista Desconocido",
      album: t.album?.name || "Álbum Desconocido",
      duration: Math.round(t.duration_ms / 1000) || 180,
      url: t.preview_url || "", // Preview URL (30s) if available, can still play if present
      coverUrl: coverUrl,
      gradientFrom: randomGradient.from,
      gradientTo: randomGradient.to,
      source: 'spotify' as const
    };
  };

  const addSingleSpotifyTrack = (spotifyTrack: any) => {
    const mapped = mapSpotifyTrackToPlayer(spotifyTrack);
    onAddTracks([mapped]);
    
    // Trigger momentary feedback animation
    setAddedTrackIds(prev => ({ ...prev, [spotifyTrack.id]: true }));
    setTimeout(() => {
      setAddedTrackIds(prev => ({ ...prev, [spotifyTrack.id]: false }));
    }, 2000);
  };

  const addAllPlaylistTracks = () => {
    if (playlistTracks.length === 0) return;
    const mappedList = playlistTracks
      .map(item => item.track)
      .filter(t => t !== null)
      .map(t => mapSpotifyTrackToPlayer(t));
      
    onAddTracks(mappedList);
    
    // Feedback
    setSelectedPlaylist(null);
  };

  // Smart Exporter that matches local tracks with Spotify matches
  const handleExportPlaylist = async () => {
    if (tracks.length === 0) {
      setError("No hay canciones en la lista actual para exportar.");
      return;
    }
    
    setExporting(true);
    setExportProgress("Iniciando exportación...");
    setExportedInfo(null);
    setError(null);
    
    try {
      const uris: string[] = [];
      
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        
        // 1. If it's already a Spotify track, retrieve its native URI
        if (track.source === 'spotify') {
          const match = track.id.match(/^spotify-([^-]+)/);
          if (match && match[1]) {
            uris.push(`spotify:track:${match[1]}`);
            continue;
          }
        }
        
        // 2. If it's a local track, search Spotify dynamically for a match!
        setExportProgress(`Buscando coincidencias para "${track.title}" (${i + 1}/${tracks.length})...`);
        try {
          const searchQuery = `${track.title} ${track.artist}`;
          const searchRes = await fetch(`/api/spotify/search?q=${encodeURIComponent(searchQuery)}`);
          if (searchRes.ok) {
            const data = await searchRes.json();
            const firstTrack = data.tracks?.items?.[0];
            if (firstTrack) {
              uris.push(firstTrack.uri);
            }
          }
        } catch (searchErr) {
          console.warn("Fallo de búsqueda al exportar canción local:", track.title, searchErr);
        }
        
        // Minor delay to respect rate limit spacing
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      
      if (uris.length === 0) {
        throw new Error("No se encontraron coincidencias en Spotify para ninguna de las pistas locales.");
      }
      
      setExportProgress("Creando playlist en tu Spotify...");
      
      const createRes = await fetch("/api/spotify/playlist/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: exportName,
          description: exportDesc + " | VibeGlass Match",
          trackUris: uris
        })
      });
      
      if (!createRes.ok) {
        const errData = await createRes.json().catch(() => ({}));
        throw new Error(errData.error || "No se pudo crear la playlist.");
      }
      
      const resData = await createRes.json();
      setExportedInfo({
        name: exportName,
        url: resData.externalUrl
      });
      
      // Refresh playlists list
      fetchPlaylists();
    } catch (err: any) {
      setError(err?.message || "Ocurrió un error al exportar.");
    } finally {
      setExporting(false);
      setExportProgress('');
    }
  };

  // Helper to dynamically suggest export playlist name
  useEffect(() => {
    if (currentTrack) {
      setExportName(`VibeGlass Mix: ${currentTrack.title}`);
    } else if (tracks.length > 0) {
      setExportName(`Mix VibeGlass - ${tracks.length} Pistas`);
    }
  }, [currentTrack, tracks.length]);

  // RENDER: NOT AUTHENTICATED OR CREDENTIALS NEEDED STATE
  if (!spotifyStatus || !spotifyStatus.authenticated) {
    return (
      <div className="flex flex-col h-full justify-between p-1" id="spotify-unauth-layout">
        <div className="flex flex-col items-center justify-center text-center py-6 px-2">
          <div className="w-14 h-14 rounded-full bg-[#1db954]/10 border border-[#1db954]/20 flex items-center justify-center mb-5 animate-pulse">
            <Disc className="w-8 h-8 text-[#1db954]" />
          </div>
          
          <h4 className="font-syne font-bold text-base text-white mb-2">Conectar con Spotify</h4>
          <p className="font-sans text-xs text-white/50 max-w-[280px] leading-relaxed mb-6">
            Vincula tu cuenta Premium para acceder a millones de pistas, tus playlists creadas y exportar mezclas automáticas de la IA.
          </p>

          <button
            onClick={handleConnect}
            disabled={isLoading}
            className="w-full max-w-[240px] flex items-center justify-center gap-2 py-3 px-4 bg-[#1db954] hover:bg-[#1ed760] active:scale-[0.98] text-black font-semibold text-xs rounded-xl shadow-[0_4px_12px_rgba(29,185,84,0.3)] transition-all duration-300 disabled:opacity-50"
            id="spotify-connect-btn"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4 fill-black" viewBox="0 0 24 24">
                <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.563.387-.857.207-2.35-1.438-5.305-1.764-8.788-.97-.336.075-.668-.135-.744-.47-.077-.336.135-.668.47-.743 3.825-.875 7.09-.5 9.712 1.102.294.18.385.563.207.857zm1.225-2.72c-.227.367-.707.487-1.074.26-2.69-1.652-6.785-2.13-9.957-1.166-.413.125-.845-.108-.97-.522-.125-.413.108-.844.522-.97 3.63-1.1 8.142-.573 11.22 1.32.367.224.487.707.26 1.074zm.105-2.82c-3.226-1.914-8.54-2.092-11.643-1.15-.494.15-1.01-.128-1.16-.622-.15-.494.128-1.01.622-1.16 3.585-1.087 9.45-.884 13.164 1.32.443.263.59.83.327 1.274-.263.443-.83.59-1.274.327z"/>
              </svg>
            )}
            Conectar Cuenta Spotify
          </button>
        </div>

        {/* Configuration Guide / Accordion */}
        <div className="border border-white/5 bg-white/[0.01] rounded-2xl p-4 mt-2">
          <details className="group focus-visible:outline-none">
            <summary className="list-none flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/40 cursor-pointer select-none group-open:text-purple-400">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Guía de Configuración
              </span>
              <span className="transition-transform duration-300 group-open:rotate-180 text-[9px]">▼</span>
            </summary>
            
            <div className="mt-3 text-[10.5px] text-white/50 leading-relaxed flex flex-col gap-2.5 pt-2 border-t border-white/5 font-sans">
              <p>
                Como estás usando tu propia app de desarrollo de Spotify, asegúrate de configurar lo siguiente:
              </p>
              <ol className="list-decimal pl-4 flex flex-col gap-1.5">
                <li>
                  Ve al <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline inline-flex items-center gap-0.5 font-semibold">Spotify Developer Dashboard <ExternalLink className="w-2.5 h-2.5" /></a> y selecciona tu app.
                </li>
                <li>
                  Registra este <strong>Redirect URI</strong> exacto en Settings de tu app de Spotify:
                  <div className="bg-black/40 p-2 rounded-lg font-mono text-[9.5px] border border-white/5 mt-1 select-all break-all text-white/70">
                    {window.location.origin}/auth/callback
                  </div>
                </li>
                <li>
                  Copia tu <strong>Client Secret</strong> de Spotify y añádelo en los Secretos de AI Studio (el menú de Configuración en el panel derecho de AI Studio, bajo la variable <strong>SPOTIFY_CLIENT_SECRET</strong>).
                </li>
              </ol>
            </div>
          </details>
        </div>
      </div>
    );
  }

  // RENDER: AUTHENTICATED STATE
  return (
    <div className="flex flex-col h-full gap-3 p-1" id="spotify-authenticated-layout">
      {/* Profile Header */}
      {spotifyUser && (
        <div className="flex items-center justify-between bg-white/[0.02] border border-white/5 p-2.5 rounded-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full overflow-hidden bg-white/5 flex-shrink-0 border border-white/10">
              {spotifyUser.images?.[0]?.url ? (
                <img src={spotifyUser.images[0].url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] bg-[#1db954]/20 text-[#1db954] font-bold">
                  {spotifyUser.display_name?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <div className="min-w-0 flex flex-col">
              <span className="font-sans font-semibold text-[11px] text-white truncate max-w-[150px]">
                {spotifyUser.display_name}
              </span>
              <span className="text-[9px] font-mono text-[#1db954] font-bold uppercase tracking-wider flex items-center gap-0.5">
                <span className="w-1 h-1 rounded-full bg-[#1db954] animate-ping" />
                {spotifyUser.product === 'premium' ? 'PREMIUM' : 'CONECTADO'}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            disabled={isLoading}
            className="flex items-center gap-1 py-1 px-2 hover:bg-red-500/10 hover:text-red-400 border border-transparent hover:border-red-500/10 text-white/30 rounded-lg text-[10px] font-medium transition-all duration-300"
            title="Cerrar sesión Spotify"
          >
            <LogOut className="w-3 h-3" />
            Salir
          </button>
        </div>
      )}

      {/* Spotify Navbar */}
      <div className="flex items-center gap-1 bg-white/[0.02] p-1 rounded-xl border border-white/5" id="spotify-sub-tabs">
        {(['buscar', 'playlists', 'top', 'exportar'] as SpotifySubTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveSubTab(tab);
              setSelectedPlaylist(null);
              setError(null);
              setExportedInfo(null);
            }}
            className={`flex-1 py-1 text-[10px] uppercase tracking-wider font-semibold rounded-lg transition-all duration-300 ${
              activeSubTab === tab
                ? 'bg-white/10 text-white border border-white/5 font-bold'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            {tab === 'buscar' && 'Buscar'}
            {tab === 'playlists' && 'Playlists'}
            {tab === 'top' && 'Top'}
            {tab === 'exportar' && 'Exportar'}
          </button>
        ))}
      </div>

      {/* SUB-TABS BODY PANELS */}
      <div className="flex-1 overflow-y-auto pr-0.5 max-h-[340px]" id="spotify-sub-tab-body">
        <AnimatePresence mode="wait">
          {/* ERRORS BANNER */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/15 rounded-xl flex items-start gap-2 text-xs text-red-400 mb-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">
                {error}
              </div>
            </div>
          )}

          {/* TAB 1: LIVE MUSIC SEARCH */}
          {activeSubTab === 'buscar' && (
            <motion.div
              key="subtab-buscar"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col gap-2.5"
            >
              <form onSubmit={handleSearch} className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-white/30 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Canciones, artistas, álbumes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white/[0.02] hover:bg-white/[0.04] focus:bg-white/[0.06] border border-white/5 focus:border-[#1db954]/40 text-xs text-white placeholder-white/20 rounded-xl pl-9 pr-14 py-2 transition-all duration-300 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoading || !searchQuery.trim()}
                  className="absolute right-2 py-1 px-2.5 bg-[#1db954] hover:bg-[#1ed760] disabled:bg-white/5 text-black disabled:text-white/30 font-bold text-[10px] rounded-lg transition-colors"
                >
                  Buscar
                </button>
              </form>

              {isLoading && searchResults.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 text-white/30">
                  <RefreshCw className="w-5 h-5 animate-spin mb-2" />
                  <span className="text-[10px] uppercase tracking-widest font-mono">Buscando...</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                {searchResults.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 transition-all duration-200"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded overflow-hidden bg-white/5 flex-shrink-0 border border-white/5">
                        {t.album?.images?.[2]?.url && (
                          <img src={t.album.images[2].url} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex flex-col">
                        <span className="text-xs font-semibold text-white truncate max-w-[210px]">{t.name}</span>
                        <span className="text-[10px] text-white/40 truncate max-w-[210px]">{t.artists?.map((a: any) => a.name).join(", ")}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => addSingleSpotifyTrack(t)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-[#1db954]/15 border border-white/5 hover:border-[#1db954]/20 text-white/40 hover:text-[#1db954] transition-all duration-300"
                      title="Añadir a la lista"
                    >
                      {addedTrackIds[t.id] ? <Check className="w-3.5 h-3.5 text-[#1db954]" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* TAB 2: PLAYLIST BROWSING */}
          {activeSubTab === 'playlists' && (
            <motion.div
              key="subtab-playlists"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col gap-2.5"
            >
              {!selectedPlaylist ? (
                // Playlists List View
                <div className="grid grid-cols-2 gap-2">
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      onClick={() => handleViewPlaylist(pl)}
                      className="flex flex-col text-left p-2.5 bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 hover:border-white/10 rounded-xl transition-all duration-300 group"
                    >
                      <div className="w-full aspect-square rounded-lg overflow-hidden bg-white/5 mb-2 relative border border-white/5">
                        {pl.images?.[0]?.url ? (
                          <img src={pl.images[0].url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-white/5">
                            <ListMusic className="w-6 h-6 text-white/20" />
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-white truncate w-full">{pl.name}</span>
                      <span className="text-[9px] text-white/35 font-mono mt-0.5">{pl.tracks?.total || 0} pistas</span>
                    </button>
                  ))}
                  {playlists.length === 0 && (
                    <div className="col-span-2 py-10 text-center text-xs text-white/30">
                      No se encontraron playlists en tu cuenta.
                    </div>
                  )}
                </div>
              ) : (
                // Selected Playlist Detail View
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-3 border-b border-white/5 pb-2.5 mb-1.5">
                    <button
                      onClick={() => setSelectedPlaylist(null)}
                      className="py-1 px-2.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white rounded-lg text-[10px] font-bold"
                    >
                      ← Volver
                    </button>
                    <div className="min-w-0 flex flex-col">
                      <span className="text-xs font-semibold text-[#1db954] truncate max-w-[200px]">{selectedPlaylist.name}</span>
                      <span className="text-[9px] text-white/30 font-mono">Expandiendo pistas</span>
                    </div>
                  </div>

                  {loadingPlaylistTracks ? (
                    <div className="flex justify-center py-10 text-white/30">
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={addAllPlaylistTracks}
                        className="w-full py-2 bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/20 text-[#a78bfa] font-semibold text-[10px] rounded-xl tracking-wider uppercase transition-colors"
                      >
                        Cargar Playlist Completa (+{playlistTracks.length})
                      </button>

                      <div className="flex flex-col gap-1.5 mt-1">
                        {playlistTracks.map((item, idx) => {
                          const t = item.track;
                          if (!t) return null;
                          return (
                            <div
                              key={`${t.id}-${idx}`}
                              className="flex items-center justify-between p-2 rounded-xl bg-white/[0.01] hover:bg-white/[0.03] border border-white/5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="text-[9px] font-mono text-white/20 w-4 text-right">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0 flex flex-col">
                                  <span className="text-xs font-semibold text-white truncate max-w-[210px]">{t.name}</span>
                                  <span className="text-[10px] text-white/40 truncate max-w-[210px]">{t.artists?.map((a: any) => a.name).join(", ")}</span>
                                </div>
                              </div>
                              <button
                                onClick={() => addSingleSpotifyTrack(t)}
                                className="p-1 rounded-lg bg-white/5 hover:bg-[#1db954]/10 text-white/40 hover:text-[#1db954] transition-colors"
                              >
                                {addedTrackIds[t.id] ? <Check className="w-3 h-3 text-[#1db954]" /> : <Plus className="w-3 h-3" />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 3: USER TOP TRACKS */}
          {activeSubTab === 'top' && (
            <motion.div
              key="subtab-top"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col gap-1.5"
            >
              <div className="text-[10px] uppercase font-mono text-white/35 tracking-wider mb-1.5">Tus Canciones Más Escuchadas</div>
              {topTracks.map((t, index) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 transition-all duration-200"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[10px] font-mono text-white/30 w-4 text-center">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="w-7 h-7 rounded overflow-hidden bg-white/5 flex-shrink-0">
                      {t.album?.images?.[2]?.url && (
                        <img src={t.album.images[2].url} alt="" className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex flex-col">
                      <span className="text-xs font-semibold text-white truncate max-w-[210px]">{t.name}</span>
                      <span className="text-[10px] text-white/40 truncate max-w-[210px]">{t.artists?.map((a: any) => a.name).join(", ")}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => addSingleSpotifyTrack(t)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-[#1db954]/15 border border-white/5 hover:border-[#1db954]/20 text-white/40 hover:text-[#1db954] transition-all duration-300"
                  >
                    {addedTrackIds[t.id] ? <Check className="w-3.5 h-3.5 text-[#1db954]" /> : <Plus className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
              {topTracks.length === 0 && (
                <div className="py-10 text-center text-xs text-white/30">
                  Cargando tus recomendaciones de Spotify...
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 4: PLAYLIST EXPORTER PANEL */}
          {activeSubTab === 'exportar' && (
            <motion.div
              key="subtab-exportar"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col gap-3.5 p-0.5"
            >
              {exportedInfo ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl flex flex-col items-center text-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <Check className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h5 className="font-syne font-bold text-sm text-white">¡Playlist Creada con Éxito!</h5>
                    <p className="font-sans text-[11px] text-white/60 mt-1">
                      Se guardó la lista actual en tu Spotify como <strong>{exportedInfo.name}</strong>.
                    </p>
                  </div>
                  <a
                    href={exportedInfo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 py-2 px-4 bg-[#1db954] hover:bg-[#1ed760] active:scale-95 text-black font-semibold text-xs rounded-xl shadow-md transition-all duration-300"
                  >
                    Abrir en Spotify
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => setExportedInfo(null)}
                    className="text-[10px] text-white/40 hover:text-white/60 mt-1 transition-colors"
                  >
                    Exportar de Nuevo
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-mono text-white/40 tracking-wider">Nombre de la Playlist</span>
                    <input
                      type="text"
                      value={exportName}
                      onChange={(e) => setExportName(e.target.value)}
                      placeholder="Mi Mezcla VibeGlass"
                      disabled={exporting}
                      className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-400 text-xs text-white rounded-xl px-3 py-2 transition-colors focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-mono text-white/40 tracking-wider">Descripción (Opcional)</span>
                    <textarea
                      value={exportDesc}
                      onChange={(e) => setExportDesc(e.target.value)}
                      placeholder="Creada con la inteligencia artificial de VibeGlass"
                      rows={2}
                      disabled={exporting}
                      className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-400 text-xs text-white rounded-xl px-3 py-2 transition-colors focus:outline-none resize-none font-sans"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-white/[0.01] border border-white/5 rounded-xl">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-white/40 tracking-wider flex items-center gap-1">
                        {exportIsPublic ? <Globe className="w-3 h-3 text-[#1db954]" /> : <Lock className="w-3 h-3 text-purple-400" />}
                        Privacidad
                      </span>
                      <span className="text-[10px] text-white/50 mt-0.5">
                        {exportIsPublic ? 'Cualquiera puede buscarla y verla' : 'Solo tú puedes verla'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => setExportIsPublic(!exportIsPublic)}
                      className={`py-1 px-2.5 rounded-lg text-[9px] font-bold uppercase transition-all duration-300 border ${
                        exportIsPublic
                          ? 'bg-[#1db954]/10 border-[#1db954]/35 text-[#1db954]'
                          : 'bg-white/5 border-white/5 text-white/50 hover:bg-white/10'
                      }`}
                    >
                      {exportIsPublic ? 'PÚBLICA' : 'PRIVADA'}
                    </button>
                  </div>

                  <div className="bg-purple-500/5 border border-purple-500/10 rounded-2xl p-3 flex items-start gap-2.5 mt-1.5">
                    <Sparkles className="w-4 h-4 text-[#a78bfa] flex-shrink-0 mt-0.5" />
                    <div className="flex-1 flex flex-col gap-1">
                      <span className="text-[10.5px] font-semibold text-[#a78bfa]">VibeGlass DJ Match activado</span>
                      <p className="text-[10px] text-white/45 leading-relaxed font-sans">
                        Si tienes canciones locales en tu queue, buscaremos automáticamente sus metadatos en Spotify para guardarlas en la playlist.
                      </p>
                    </div>
                  </div>

                  {exporting ? (
                    <div className="flex flex-col items-center justify-center p-3 text-center gap-2">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#1db954]" />
                      <span className="text-xs text-white/70 font-sans font-medium">{exportProgress}</span>
                    </div>
                  ) : (
                    <button
                      onClick={handleExportPlaylist}
                      disabled={tracks.length === 0}
                      className="w-full flex items-center justify-center gap-1.5 py-3 px-4 bg-[#1db954] hover:bg-[#1ed760] disabled:bg-white/5 text-black disabled:text-white/30 font-bold text-xs rounded-xl tracking-wider uppercase transition-all duration-300 shadow-md active:scale-[0.98]"
                    >
                      Exportar a Spotify ({tracks.length} Pistas)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
