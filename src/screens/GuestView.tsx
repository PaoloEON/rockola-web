import React, { useEffect, useState, useMemo } from 'react';
import {
  Music2,
  Plus,
  Users,
  LogOut,
  ListMusic,
  CheckCircle2,
  Search,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  User,
  Radio,
  RotateCcw
} from 'lucide-react';
import YouTube from 'react-youtube';
import type { Song, RoomTipo } from '../types';
import { subscribeToQueue, subscribeToRoom, addSongToQueue, voteSong, reinsertSongToQueue } from '../services/firebase';
import { searchYouTube, type YouTubeSearchResult } from '../services/youtube';

interface GuestViewProps {
  roomCode: string;
  userName: string;
  onLeaveRoom: () => void;
}

/**
 * Función auxiliar para extraer el ID de 11 caracteres de YouTube
 */
export function extractYouTubeId(urlOrId: string): string {
  const cleanStr = urlOrId.trim();
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = cleanStr.match(regExp);

  if (match && match[2].length === 11) {
    return match[2];
  }
  
  if (cleanStr.length === 11 && !cleanStr.includes(' ')) {
    return cleanStr;
  }

  return '';
}

export const GuestView: React.FC<GuestViewProps> = ({ roomCode, userName, onLeaveRoom }) => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [tipoSala, setTipoSala] = useState<RoomTipo>('tradicional');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<YouTubeSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [votedSongs, setVotedSongs] = useState<Record<string, 'up' | 'down'>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Suscripción a la sala y cola en tiempo real
  useEffect(() => {
    const unsubQueue = subscribeToQueue(roomCode, (fetchedSongs) => {
      setSongs(fetchedSongs);
    });
    const unsubRoom = subscribeToRoom(roomCode, (roomData) => {
      if (roomData?.tipoSala) {
        setTipoSala(roomData.tipoSala);
      }
    });
    return () => {
      unsubQueue();
      unsubRoom();
    };
  }, [roomCode]);

  const currentSong = useMemo(() => {
    return songs.find((s) => s.estado === 'reproduciendo');
  }, [songs]);

  const pendingSongs = useMemo(() => {
    return songs.filter((s) => s.estado === 'pendiente');
  }, [songs]);

  const playedSongs = useMemo(() => {
    return songs.filter((s) => s.estado === 'reproducida');
  }, [songs]);

  // Ejecutar Búsqueda en YouTube
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const directId = extractYouTubeId(query);

    setIsSearching(true);
    try {
      if (directId) {
        const results = await searchYouTube(directId);
        if (results.length > 0) {
          setSearchResults(results);
        } else {
          setSearchResults([
            {
              id_cancion: directId,
              titulo: `Video YouTube (${directId})`,
              canal: 'YouTube',
              thumbnail: `https://img.youtube.com/vi/${directId}/mqdefault.jpg`
            }
          ]);
        }
      } else {
        const results = await searchYouTube(query);
        setSearchResults(results);
        if (results.length === 0) {
          setErrorMsg('No se encontraron resultados para tu búsqueda.');
        }
      }
    } catch (err) {
      console.error('Error al buscar:', err);
      if (directId) {
        setSearchResults([
          {
            id_cancion: directId,
            titulo: `Video YouTube (${directId})`,
            canal: 'Enlace Directo',
            thumbnail: `https://img.youtube.com/vi/${directId}/mqdefault.jpg`
          }
        ]);
      } else {
        setErrorMsg('No se pudo realizar la búsqueda en YouTube.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  // Agregar canción a la cola en Firebase
  const handleAddSongToQueue = async (song: { id_cancion: string; titulo: string }) => {
    setAddingId(song.id_cancion);
    setErrorMsg(null);

    try {
      await addSongToQueue(roomCode, {
        id_cancion: song.id_cancion,
        titulo: song.titulo,
        estado: 'pendiente',
        origen: 'usuario',
        solicitado_por: userName || 'Invitado',
        votos: 0,
        timestamp: Date.now()
      });

      setSuccessMsg(`"${song.titulo}" agregada a la cola`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error('Error al agregar canción:', err);
      setErrorMsg('Error al agregar la canción a la cola.');
    } finally {
      setAddingId(null);
    }
  };

  // Sistema de votos (Upvote / Downvote)
  const handleVote = async (songId?: string, type: 'up' | 'down' = 'up') => {
    if (!songId) return;

    const previousVote = votedSongs[songId];
    let delta = 0;

    if (previousVote === type) {
      // Cancelar voto
      delta = type === 'up' ? -1 : 1;
      setVotedSongs((prev) => {
        const next = { ...prev };
        delete next[songId];
        return next;
      });
    } else if (previousVote) {
      // Cambiar de 'up' a 'down' o viceversa (+2 o -2)
      delta = type === 'up' ? 2 : -2;
      setVotedSongs((prev) => ({ ...prev, [songId]: type }));
    } else {
      // Voto nuevo (+1 o -1)
      delta = type === 'up' ? 1 : -1;
      setVotedSongs((prev) => ({ ...prev, [songId]: type }));
    }

    try {
      await voteSong(roomCode, songId, delta);
    } catch (err) {
      console.error('Error al registrar voto:', err);
    }
  };

  // Reinsertar canción del historial a la cola de pendientes
  const handleReinsertSong = async (songId?: string) => {
    if (!songId) return;
    try {
      await reinsertSongToQueue(roomCode, songId);
      setSuccessMsg('Canción reinsertada en la cola');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error('Error al reinsertar canción:', err);
      setErrorMsg('Error al reinsertar la canción a la cola.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans w-full overflow-x-hidden">
      {/* Header Bar */}
      <header className="bg-slate-900/90 border-b border-slate-800 sticky top-0 z-20 backdrop-blur-md px-4 sm:px-6 py-3.5 sm:py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-2">
                <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-cyan-400 truncate max-w-[120px] sm:max-w-none">
                  {userName}
                </span>
                <span className="text-slate-600">&bull;</span>
                <span className="text-[10px] sm:text-xs text-slate-400 shrink-0">Sala <span className="font-mono text-cyan-300 font-bold">{roomCode}</span></span>
                <span className="text-slate-600">&bull;</span>
                <span className="text-[10px] sm:text-xs font-medium px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                  {tipoSala === 'sincronizada' ? 'Sala Sincronizada' : 'Rockola Tradicional'}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-100 truncate">Rockola Team</h1>
            </div>
          </div>

          <button
            onClick={onLeaveRoom}
            className="min-h-[40px] min-w-[40px] p-2.5 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-slate-400 rounded-xl transition-all border border-slate-700 cursor-pointer flex items-center justify-center touch-manipulation shrink-0"
            title="Salir de la Sala"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3.5 sm:p-6 space-y-4 sm:space-y-6 overflow-x-hidden">
        {/* Search Card */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4 w-full">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-gradient-to-r from-purple-600/20 to-pink-600/20 text-pink-400 rounded-xl shrink-0">
              <Search className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg md:text-xl font-bold text-slate-100 truncate">Buscador de Canciones</h2>
              <p className="text-xs text-slate-400 leading-snug">Busca en YouTube o pega un enlace para sugerir la canción</p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm rounded-xl break-words">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-green-500/10 border border-green-500/30 text-green-300 text-xs sm:text-sm rounded-xl flex items-center space-x-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
              <span className="truncate">{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5 sm:gap-2 w-full">
            <div className="relative flex-1 w-full">
              <input
                type="text"
                required
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nombre de canción, artista o URL..."
                className="w-full min-h-[48px] bg-slate-950/80 border border-slate-700 focus:border-pink-500 text-slate-100 placeholder-slate-500 text-base sm:text-sm py-3 pl-10 pr-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-500/20 transition-all"
              />
              <Music2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-4" />
            </div>

            <button
              type="submit"
              disabled={isSearching || !searchQuery.trim()}
              className="w-full sm:w-auto min-h-[48px] py-3 px-5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 active:scale-[0.98] text-white font-semibold text-sm rounded-xl shadow-lg shadow-pink-600/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0 touch-manipulation"
            >
              {isSearching ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Buscar</span>
                </>
              )}
            </button>
          </form>

          {/* Search Results Display */}
          {searchResults.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-800 space-y-3 w-full">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resultados de Búsqueda ({searchResults.length})
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                {searchResults.map((result) => {
                  const isAdding = addingId === result.id_cancion;
                  return (
                    <div
                      key={result.id_cancion}
                      className="bg-slate-950/70 border border-slate-800 hover:border-purple-500/40 rounded-xl p-3 flex space-x-3 items-center transition-all group w-full min-w-0"
                    >
                      {result.thumbnail && (
                        <img
                          src={result.thumbnail}
                          alt={result.titulo}
                          className="w-20 h-14 sm:w-24 sm:h-16 object-cover rounded-lg shrink-0 bg-slate-900"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-200 line-clamp-2 leading-tight group-hover:text-purple-300 transition-colors break-words">
                          {result.titulo}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{result.canal}</p>
                      </div>

                      <button
                        onClick={() => handleAddSongToQueue(result)}
                        disabled={isAdding}
                        className="min-h-[44px] min-w-[44px] p-2.5 bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white rounded-xl transition-colors shrink-0 cursor-pointer disabled:opacity-50 flex items-center justify-center touch-manipulation"
                        title="Agregar a la cola"
                      >
                        {isAdding ? (
                          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live Song Playing Indicator Banner & Synced Player */}
        {currentSong && (
          <div className="bg-gradient-to-r from-purple-950/50 via-slate-900 to-pink-950/50 border border-purple-500/40 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-xl min-w-0 w-full">
            <div className="flex items-center space-x-3 sm:space-x-4">
              <div className="p-2.5 sm:p-3 bg-purple-500/20 text-purple-300 rounded-xl shrink-0 flex items-center justify-center relative">
                <Radio className="w-5 h-5 sm:w-6 sm:h-6 text-purple-400 animate-pulse" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded-full animate-pulse border border-purple-500/30">
                    SONANDO EN VIVO
                  </span>
                  {tipoSala === 'sincronizada' && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-pink-300 bg-pink-500/20 px-2 py-0.5 rounded-full border border-pink-500/30">
                      AUDIO SINCRONIZADO
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-100 truncate mt-1">{currentSong.titulo}</h3>
                <p className="text-xs text-slate-400 flex items-center space-x-2 mt-0.5 truncate">
                  <span className="text-cyan-300 truncate">Sugirió: {currentSong.solicitado_por || 'Invitado'}</span>
                  <span className="shrink-0">&bull;</span>
                  <span className="text-pink-400 font-semibold shrink-0">{currentSong.votos || 0} votos</span>
                </p>
              </div>
            </div>

            {/* If Synced Room, mount YouTube player for synchronized audio */}
            {tipoSala === 'sincronizada' && (
              <div className="w-full aspect-video max-h-48 rounded-xl overflow-hidden bg-black border border-purple-500/30">
                <YouTube
                  videoId={currentSong.id_cancion}
                  opts={{
                    height: '100%',
                    width: '100%',
                    playerVars: { autoplay: 1, controls: 1 }
                  }}
                  className="w-full h-full"
                  iframeClassName="w-full h-full"
                />
              </div>
            )}
          </div>
        )}

        {/* Real-time Queue Display with Voting */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4 w-full">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2 min-w-0">
              <ListMusic className="w-5 h-5 text-cyan-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-slate-200 truncate">Cola de Reproducción en Vivo</h3>
            </div>
            <span className="px-2.5 py-0.5 bg-slate-800 text-[11px] sm:text-xs font-mono font-semibold text-slate-400 rounded-full shrink-0">
              {pendingSongs.length} pendientes
            </span>
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            {pendingSongs.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs sm:text-sm">
                No hay canciones pendientes en la cola. ¡Usa el buscador para sugerir una!
              </div>
            ) : (
              pendingSongs.map((song, index) => {
                const userVote = song.id ? votedSongs[song.id] : undefined;
                return (
                  <div
                    key={song.id || index}
                    className="p-3 sm:p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl flex items-center justify-between gap-2.5 sm:gap-3 hover:border-slate-700 transition-all min-w-0 w-full"
                  >
                    <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 flex-1">
                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-800 text-cyan-400 text-xs sm:text-sm font-mono font-bold flex items-center justify-center shrink-0">
                        #{index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium text-slate-200 truncate">{song.titulo}</p>
                        <div className="flex items-center space-x-2 text-[11px] sm:text-xs text-slate-400 mt-0.5">
                          <span className="flex items-center space-x-1 text-cyan-300 truncate">
                            <User className="w-3 h-3 shrink-0" />
                            <span className="truncate">{song.solicitado_por || 'Invitado'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Voting Controls */}
                    <div className="flex items-center space-x-1 sm:space-x-2 shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-1">
                      <button
                        onClick={() => handleVote(song.id, 'up')}
                        className={`min-h-[40px] min-w-[40px] p-2 rounded-lg transition-colors cursor-pointer flex items-center justify-center touch-manipulation ${
                          userVote === 'up'
                            ? 'bg-purple-600 text-white'
                            : 'hover:bg-slate-800 text-slate-400 hover:text-purple-300'
                        }`}
                        title="Votar a favor (+1)"
                      >
                        <ThumbsUp className="w-4 h-4" />
                      </button>

                      <span
                        className={`font-mono text-xs sm:text-sm font-bold px-1.5 min-w-[24px] text-center ${
                          (song.votos || 0) > 0
                            ? 'text-pink-400'
                            : (song.votos || 0) < 0
                            ? 'text-red-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {song.votos || 0}
                      </span>

                      <button
                        onClick={() => handleVote(song.id, 'down')}
                        className={`min-h-[40px] min-w-[40px] p-2 rounded-lg transition-colors cursor-pointer flex items-center justify-center touch-manipulation ${
                          userVote === 'down'
                            ? 'bg-red-600 text-white'
                            : 'hover:bg-slate-800 text-slate-400 hover:text-red-300'
                        }`}
                        title="Votar en contra (-1)"
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* History Section */}
        {playedSongs.length > 0 && (
          <div className="bg-slate-900/40 border border-slate-800/60 rounded-2xl p-3.5 sm:p-4 w-full">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500 mb-2.5 uppercase tracking-wider">
              Historial de reproducciones ({playedSongs.length})
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
              {playedSongs.map((song, idx) => (
                <div
                  key={song.id || idx}
                  className="p-2 sm:p-2.5 bg-slate-950/60 hover:bg-slate-950 border border-slate-800/80 rounded-xl flex items-center justify-between gap-2 transition-colors min-w-0"
                >
                  <div className="flex items-center space-x-2 min-w-0 flex-1">
                    <CheckCircle2 className="w-4 h-4 text-slate-600 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-300 line-through truncate">{song.titulo}</p>
                      <p className="text-[10px] text-slate-500 truncate mt-0.5">Por {song.solicitado_por || 'Invitado'}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleReinsertSong(song.id)}
                    className="min-h-[34px] px-2.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 rounded-lg transition-all text-xs font-semibold flex items-center space-x-1.5 shrink-0 cursor-pointer touch-manipulation"
                    title="Volver a agregar a la cola"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reagregar</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
