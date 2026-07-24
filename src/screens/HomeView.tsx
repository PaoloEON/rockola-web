import React, { useState } from 'react';
import { Disc3, Radio, Users, Sparkles, ArrowRight, User, Wifi } from 'lucide-react';
import { generateRoomCode, createRoom, checkRoomExists } from '../services/firebase';
import type { RoomTipo } from '../types';

interface HomeViewProps {
  onStartSession: (roomCode: string, role: 'host' | 'guest', userName: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onStartSession }) => {
  const [joinCode, setJoinCode] = useState('');
  const [guestName, setGuestName] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<RoomTipo>('tradicional');
  const [loadingHost, setLoadingHost] = useState(false);
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateRoom = async () => {
    setLoadingHost(true);
    setErrorMsg(null);
    try {
      const newCode = generateRoomCode();
      await createRoom(newCode, selectedTipo);
      onStartSession(newCode, 'host', 'Anfitrión');
    } catch (err) {
      console.error('Error al crear sala:', err);
      setErrorMsg('Ocurrió un error al crear la sala. Inténtalo de nuevo.');
    } finally {
      setLoadingHost(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase();
    if (cleanCode.length !== 4) {
      setErrorMsg('El código debe tener exactamente 4 caracteres.');
      return;
    }

    const finalName = guestName.trim() || 'Invitado';

    setLoadingGuest(true);
    setErrorMsg(null);
    try {
      const exists = await checkRoomExists(cleanCode);
      if (exists) {
        onStartSession(cleanCode, 'guest', finalName);
      } else {
        setErrorMsg(`La sala "${cleanCode}" no fue encontrada. Revisa el código.`);
      }
    } catch (err) {
      console.error('Error al unirse a sala:', err);
      onStartSession(cleanCode, 'guest', finalName);
    } finally {
      setLoadingGuest(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 relative overflow-x-hidden font-sans w-full">
      {/* Background Decorative Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 sm:w-96 sm:h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-64 h-64 sm:w-80 sm:h-80 bg-pink-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-56 h-56 sm:w-72 sm:h-72 bg-cyan-600/15 rounded-full blur-3xl pointer-events-none" />

      <main className="w-full max-w-md z-10 space-y-6 sm:space-y-8 px-2 sm:px-0 my-auto">
        {/* App Header / Logo */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center p-3.5 sm:p-4 bg-slate-900/80 border border-purple-500/30 rounded-2xl shadow-xl shadow-purple-900/20 backdrop-blur-md mb-1 sm:mb-2 group">
            <Disc3 className="w-10 h-10 sm:w-12 sm:h-12 text-purple-400 animate-spin-slow group-hover:text-pink-400 transition-colors" />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 bg-clip-text text-transparent break-words">
            Rockola Team
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm max-w-xs mx-auto leading-relaxed">
            Música colaborativa en tiempo real. Crea tu sala o únete para armar la playlist perfecta.
          </p>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm p-3.5 rounded-xl text-center break-words">
            {errorMsg}
          </div>
        )}

        {/* Action Cards Container */}
        <div className="space-y-4 w-full">
          {/* Card 1: Crear Sala (Host) */}
          <div className="bg-slate-900/70 border border-slate-800 hover:border-purple-500/40 rounded-2xl p-4 sm:p-6 transition-all duration-300 backdrop-blur-md shadow-lg w-full space-y-4">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-purple-500/10 text-purple-400 rounded-xl shrink-0">
                <Radio className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-semibold text-slate-100 truncate">Crear una Sala</h2>
                <p className="text-xs text-slate-400 leading-snug">Sé el Anfitrión y define el tipo de sala</p>
              </div>
            </div>

            {/* Room Type Selector Cards */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400">
                Tipo de Sala:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTipo('tradicional')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    selectedTipo === 'tradicional'
                      ? 'bg-purple-950/60 border-purple-500 text-white shadow-md shadow-purple-950/50'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center space-x-1.5 font-bold text-xs">
                      <Radio className={`w-4 h-4 ${selectedTipo === 'tradicional' ? 'text-purple-400' : 'text-slate-500'}`} />
                      <span>Tradicional</span>
                    </div>
                    {selectedTipo === 'tradicional' && (
                      <span className="w-2 h-2 rounded-full bg-purple-400 shadow-sm shadow-purple-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Solo el anfitrión reproduce audio en vivo.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTipo('sincronizada')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    selectedTipo === 'sincronizada'
                      ? 'bg-purple-950/60 border-purple-500 text-white shadow-md shadow-purple-950/50'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center space-x-1.5 font-bold text-xs">
                      <Wifi className={`w-4 h-4 ${selectedTipo === 'sincronizada' ? 'text-pink-400' : 'text-slate-500'}`} />
                      <span>Sincronizada</span>
                    </div>
                    {selectedTipo === 'sincronizada' && (
                      <span className="w-2 h-2 rounded-full bg-pink-400 shadow-sm shadow-pink-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Audio sincronizado en tiempo real para todos.
                  </p>
                </button>
              </div>
            </div>

            <button
              onClick={handleCreateRoom}
              disabled={loadingHost}
              className="w-full min-h-[48px] py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 active:scale-[0.98] text-white font-semibold text-sm sm:text-base rounded-xl shadow-lg shadow-purple-600/25 flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer touch-manipulation"
            >
              {loadingHost ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Crear Sala como Anfitrión</span>
                </>
              )}
            </button>
          </div>

          {/* Card 2: Unirse a Sala (Guest) */}
          <div className="bg-slate-900/70 border border-slate-800 hover:border-cyan-500/40 rounded-2xl p-4 sm:p-6 transition-all duration-300 backdrop-blur-md shadow-lg space-y-4 w-full">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-cyan-500/10 text-cyan-400 rounded-xl shrink-0">
                <Users className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-semibold text-slate-100 truncate">Unirse a una Sala</h2>
                <p className="text-xs text-slate-400 leading-snug">Ingresa como Invitado para sugerir canciones</p>
              </div>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-3.5 w-full">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Tu Nombre o Apodo
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Ej. Dj Carlos"
                    className="w-full min-h-[48px] bg-slate-950/80 border border-slate-700 focus:border-cyan-400 text-slate-100 placeholder-slate-500 text-base sm:text-sm py-2.5 pl-9 pr-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Código de Sala (4 caracteres)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ej: A7X9"
                  className="w-full min-h-[48px] bg-slate-950/80 border border-slate-700 focus:border-cyan-400 text-slate-100 placeholder-slate-500 text-center font-mono tracking-widest text-xl sm:text-2xl py-2.5 px-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all uppercase"
                />
              </div>

              <button
                type="submit"
                disabled={loadingGuest || joinCode.trim().length !== 4}
                className="w-full min-h-[48px] py-3 px-4 bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-cyan-300 font-semibold text-sm sm:text-base rounded-xl border border-cyan-500/30 flex items-center justify-center space-x-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer touch-manipulation"
              >
                {loadingGuest ? (
                  <div className="w-5 h-5 border-2 border-cyan-300 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Entrar a la Sala</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Footer info */}
        <footer className="text-center text-[11px] sm:text-xs text-slate-500 pb-2">
          Rockola Team &bull; Sincronización en vivo con Firebase RTDB
        </footer>
      </main>
    </div>
  );
};
