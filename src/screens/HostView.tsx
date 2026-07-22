import React, { useEffect, useState, useMemo } from 'react';
import YouTube, { type YouTubeEvent, type YouTubePlayer } from 'react-youtube';
import {
  Copy,
  Check,
  LogOut,
  Music,
  Play,
  Pause,
  SkipForward,
  Radio,
  CheckCircle2,
  ListMusic,
  Trash2,
  ChevronUp,
  ChevronDown,
  User,
  ThumbsUp,
  Video,
  Headphones
} from 'lucide-react';
import type { Song } from '../types';
import {
  subscribeToQueue,
  updateSongStatus,
  removeSongFromQueue,
  updateSongPriority
} from '../services/firebase';

interface HostViewProps {
  roomCode: string;
  onLeaveRoom: () => void;
}

export const HostView: React.FC<HostViewProps> = ({ roomCode, onLeaveRoom }) => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [copied, setCopied] = useState(false);
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isVideoMode, setIsVideoMode] = useState(true);

  // Escuchar la cola de la sala en tiempo real
  useEffect(() => {
    const unsubscribe = subscribeToQueue(roomCode, (fetchedSongs) => {
      setSongs(fetchedSongs);
    });
    return () => unsubscribe();
  }, [roomCode]);

  // Canción reproduciendo actualmente (si existe)
  const currentSong = useMemo(() => {
    return songs.find((s) => s.estado === 'reproduciendo');
  }, [songs]);

  // Canciones pendientes
  const pendingSongs = useMemo(() => {
    return songs.filter((s) => s.estado === 'pendiente');
  }, [songs]);

  // Canciones ya reproducidas
  const playedSongs = useMemo(() => {
    return songs.filter((s) => s.estado === 'reproducida');
  }, [songs]);

  // Transición automática: Si no hay canción sonando pero hay pendientes, activar la primera
  useEffect(() => {
    if (!currentSong && pendingSongs.length > 0) {
      const nextSong = pendingSongs[0];
      if (nextSong.id) {
        updateSongStatus(roomCode, nextSong.id, 'reproduciendo');
      }
    }
  }, [currentSong, pendingSongs, roomCode]);

  // Manejador cuando el reproductor está listo
  const handlePlayerReady = (event: YouTubeEvent) => {
    setPlayer(event.target);
    setIsPlaying(true);
  };

  // Manejador del fin de la canción (Soft Delete -> cambiar a 'reproducida')
  const handleSongEnd = async () => {
    if (currentSong && currentSong.id) {
      await updateSongStatus(roomCode, currentSong.id, 'reproducida');
    }
  };

  // Saltar canción (Skip)
  const handleSkipSong = async () => {
    if (currentSong && currentSong.id) {
      await updateSongStatus(roomCode, currentSong.id, 'reproducida');
    }
  };

  // Play / Pausa interactivo
  const togglePlayPause = () => {
    if (!player) return;
    if (isPlaying) {
      player.pauseVideo();
      setIsPlaying(false);
    } else {
      player.playVideo();
      setIsPlaying(true);
    }
  };

  // Eliminar canción de la cola
  const handleDeleteSong = async (songId?: string) => {
    if (!songId) return;
    await removeSongFromQueue(roomCode, songId);
  };

  // Ajustar prioridad (subir o bajar en la lista)
  const handlePriorityChange = async (song: Song, delta: number) => {
    if (!song.id) return;
    const currentOrden = song.orden || 0;
    await updateSongPriority(roomCode, song.id, currentOrden + delta);
  };

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const youtubeOptions = {
    height: '100%',
    width: '100%',
    playerVars: {
      autoplay: 1,
      controls: 1,
      modestbranding: 1,
      rel: 0,
    },
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Header Bar */}
      <header className="bg-slate-900/90 border-b border-slate-800 sticky top-0 z-20 backdrop-blur-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-purple-500/20 text-purple-400 rounded-xl">
              <Radio className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-purple-400">Anfitrión</span>
                <span className="text-slate-600">&bull;</span>
                <span className="text-xs text-slate-400">Sala en Vivo</span>
              </div>
              <h1 className="text-xl font-bold text-slate-100">Rockola Team</h1>
            </div>
          </div>

          {/* Room Code Badge & Exit */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center bg-slate-950 border border-purple-500/30 rounded-xl px-4 py-1.5 space-x-3 shadow-inner">
              <div className="text-xs text-slate-400">CÓDIGO:</div>
              <span className="font-mono text-xl font-black tracking-widest text-purple-300">
                {roomCode}
              </span>
              <button
                onClick={copyRoomCode}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                title="Copiar código"
              >
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <button
              onClick={onLeaveRoom}
              className="p-2.5 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-slate-400 rounded-xl transition-all border border-slate-700 cursor-pointer"
              title="Salir de la Sala"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Player & Host Playback Controls (7 cols) */}
        <section className="lg:col-span-7 flex flex-col space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col flex-1">
            {/* Player Header with Video vs Solo Audio Toggle */}
            <div className="p-4 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Play className="w-5 h-5 text-purple-400 fill-purple-400" />
                <span className="text-sm font-semibold text-slate-200">Reproductor Principal</span>
              </div>

              {/* Mode Toggle Switch (Video vs Solo Audio) */}
              <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-xl p-1 space-x-1">
                <button
                  onClick={() => setIsVideoMode(true)}
                  className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isVideoMode
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Mostrar reproductor de video"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Modo Video</span>
                </button>
                <button
                  onClick={() => setIsVideoMode(false)}
                  className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    !isVideoMode
                      ? 'bg-pink-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Ocultar video (reproducir solo audio)"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Solo Audio</span>
                </button>
              </div>
            </div>

            {/* Video / Audio Container */}
            <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
              {currentSong ? (
                <>
                  {/*
                    El iframe de YouTube permanece montado permanentemente en el DOM para evitar 
                    que el audio se corte o reinicie al alternar entre Modo Video y Modo Solo Audio.
                  */}
                  <div
                    className={
                      isVideoMode
                        ? 'w-full h-full'
                        : 'absolute inset-0 opacity-0 pointer-events-none w-1 h-1 overflow-hidden'
                    }
                  >
                    <YouTube
                      videoId={currentSong.id_cancion}
                      opts={youtubeOptions}
                      onReady={handlePlayerReady}
                      onEnd={handleSongEnd}
                      className="w-full h-full"
                      iframeClassName="w-full h-full"
                    />
                  </div>

                  {/* Interfaz visual elegante para Modo Solo Audio */}
                  {!isVideoMode && (
                    <div className="relative w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-950 via-purple-950/40 to-slate-950 select-none">
                      {/* Album art / Thumbnail con resplandor ambiental */}
                      <div className="relative group mb-3">
                        <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl blur-lg opacity-40 animate-pulse" />
                        <img
                          src={`https://img.youtube.com/vi/${currentSong.id_cancion}/hqdefault.jpg`}
                          alt={currentSong.titulo}
                          className="relative w-44 h-32 sm:w-60 sm:h-40 object-cover rounded-xl shadow-2xl border border-purple-500/20"
                        />
                      </div>

                      {/* Ecualizador animado */}
                      <div className="flex items-end space-x-1.5 h-6 mb-3">
                        <div className="w-1.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.4s] h-full" />
                        <div className="w-1.5 bg-pink-400 rounded-full animate-bounce [animation-delay:-0.2s] h-3/4" />
                        <div className="w-1.5 bg-cyan-400 rounded-full animate-bounce h-full" />
                        <div className="w-1.5 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.3s] h-1/2" />
                        <div className="w-1.5 bg-pink-400 rounded-full animate-bounce [animation-delay:-0.1s] h-4/5" />
                      </div>

                      {/* Info del tema */}
                      <div className="text-center space-y-1 max-w-md">
                        <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30">
                          MODO SOLO AUDIO
                        </span>
                        <h3 className="text-lg font-bold text-slate-100 line-clamp-1">{currentSong.titulo}</h3>
                        <p className="text-xs text-slate-400">Sugirió: {currentSong.solicitado_por || 'Invitado'}</p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center p-8 space-y-3">
                  <div className="inline-flex p-4 bg-slate-800/60 rounded-full text-slate-500 mb-1">
                    <Music className="w-10 h-10 animate-bounce" />
                  </div>
                  <h3 className="text-lg font-medium text-slate-300">Esperando canciones...</h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Los invitados pueden unirse con el código <span className="font-mono text-purple-400">{roomCode}</span> y sugerir temas.
                  </p>
                </div>
              )}
            </div>

            {/* Interactive Host Playback Controls Bar */}
            {currentSong && (
              <div className="p-4 bg-slate-950/80 border-t border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1 pr-4">
                    <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider">Sonando en Vivo</span>
                    <h2 className="text-base font-bold text-slate-100 truncate">{currentSong.titulo}</h2>
                    <div className="flex items-center space-x-3 text-xs text-slate-400 mt-0.5">
                      <span className="flex items-center space-x-1 text-cyan-300">
                        <User className="w-3 h-3" />
                        <span>{currentSong.solicitado_por || 'Invitado'}</span>
                      </span>
                      <span>&bull;</span>
                      <span className="flex items-center space-x-1 text-pink-400">
                        <ThumbsUp className="w-3 h-3" />
                        <span>{currentSong.votos || 0} votos</span>
                      </span>
                    </div>
                  </div>

                  {/* Playback Control Buttons */}
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={togglePlayPause}
                      className="p-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-600/30 transition-all active:scale-95 cursor-pointer"
                      title={isPlaying ? 'Pausar' : 'Reproducir'}
                    >
                      {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                    </button>

                    <button
                      onClick={handleSkipSong}
                      className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl transition-all active:scale-95 cursor-pointer flex items-center space-x-1"
                      title="Saltar Canción (Skip)"
                    >
                      <SkipForward className="w-5 h-5" />
                      <span className="text-xs font-semibold hidden sm:inline">Siguiente</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Interactive Queue & Priority Controls (5 cols) */}
        <section className="lg:col-span-5 flex flex-col space-y-6">
          {/* Pending Queue Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-xl flex-1 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center space-x-2">
                <ListMusic className="w-5 h-5 text-pink-400" />
                <h2 className="text-base font-bold text-slate-200">Cola de Reproducción</h2>
              </div>
              <span className="px-2.5 py-0.5 bg-slate-800 text-xs font-mono font-semibold text-slate-400 rounded-full">
                {pendingSongs.length} pendientes
              </span>
            </div>

            {/* Song List */}
            <div className="space-y-3 overflow-y-auto max-h-[420px] pr-1 scrollbar-thin scrollbar-thumb-slate-800">
              {pendingSongs.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-sm">
                  No hay canciones en cola.
                </div>
              ) : (
                pendingSongs.map((song, index) => (
                  <div
                    key={song.id || index}
                    className="p-3.5 bg-slate-950/70 hover:bg-slate-950 border border-slate-800/80 rounded-xl flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-slate-800 text-slate-400 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-200 truncate">{song.titulo}</p>
                        <div className="flex items-center space-x-2 text-xs text-slate-400 mt-0.5">
                          <span className="text-cyan-400">{song.solicitado_por || 'Invitado'}</span>
                          <span>&bull;</span>
                          <span className="text-pink-400 font-semibold">{song.votos || 0} votos</span>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Actions for Host */}
                    <div className="flex items-center space-x-1 shrink-0 ml-2">
                      {/* Priority Up / Down Buttons */}
                      <div className="flex flex-col space-y-0.5">
                        <button
                          onClick={() => handlePriorityChange(song, 1)}
                          className="p-1 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 rounded transition-colors cursor-pointer"
                          title="Subir prioridad"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handlePriorityChange(song, -1)}
                          className="p-1 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 rounded transition-colors cursor-pointer"
                          title="Bajar prioridad"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Delete Button */}
                      <button
                        onClick={() => handleDeleteSong(song.id)}
                        className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                        title="Eliminar de la cola"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* History Card (Reproducidas) */}
          {playedSongs.length > 0 && (
            <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-4">
              <div className="flex items-center space-x-2 text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span>Historial ({playedSongs.length})</span>
              </div>
              <div className="space-y-2 max-h-36 overflow-y-auto">
                {playedSongs.map((song, idx) => (
                  <div key={song.id || idx} className="text-xs text-slate-500 truncate flex items-center justify-between">
                    <span className="line-through">{song.titulo}</span>
                    <span className="text-[10px] text-slate-600">Por {song.solicitado_por}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
