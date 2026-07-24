import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  set,
  push,
  get,
  update,
  remove,
  runTransaction,
  onValue
} from 'firebase/database';
import type { Unsubscribe } from 'firebase/database';
import type { Song, SongEstado, Room, RoomTipo } from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Inicializar Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getDatabase(app);

/**
 * Genera un código de sala aleatorio de 4 caracteres alfanuméricos en mayúsculas
 */
export function generateRoomCode(): string {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 4; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

/**
 * Crea una nueva sala en Firebase Realtime Database con su tipo de sala ('tradicional' | 'sincronizada')
 */
export async function createRoom(code: string, tipoSala: RoomTipo = 'tradicional'): Promise<string> {
  const formattedCode = code.toUpperCase();
  const roomRef = ref(db, `rooms/${formattedCode}`);
  await set(roomRef, {
    code: formattedCode,
    createdAt: Date.now(),
    status: 'active',
    tipoSala: tipoSala,
    songs: {}
  });
  return formattedCode;
}

/**
 * Verifica si una sala existe en Firebase Realtime Database
 */
export async function checkRoomExists(code: string): Promise<boolean> {
  const formattedCode = code.toUpperCase();
  const roomRef = ref(db, `rooms/${formattedCode}`);
  const snapshot = await get(roomRef);
  return snapshot.exists();
}

/**
 * Obtiene los detalles de una sala desde Firebase Realtime Database
 */
export async function getRoomInfo(code: string): Promise<Room | null> {
  const formattedCode = code.toUpperCase();
  const roomRef = ref(db, `rooms/${formattedCode}`);
  const snapshot = await get(roomRef);
  if (snapshot.exists()) {
    return snapshot.val() as Room;
  }
  return null;
}

/**
 * Suscribe un callback a la información general de la sala en tiempo real
 */
export function subscribeToRoom(
  roomCode: string,
  callback: (room: Room | null) => void
): Unsubscribe {
  const formattedCode = roomCode.toUpperCase();
  const roomRef = ref(db, `rooms/${formattedCode}`);
  return onValue(roomRef, (snapshot) => {
    if (snapshot.exists()) {
      callback(snapshot.val() as Room);
    } else {
      callback(null);
    }
  });
}

/**
 * Agrega una canción a la cola de una sala
 */
export async function addSongToQueue(roomCode: string, songData: Omit<Song, 'id'>): Promise<string> {
  const formattedCode = roomCode.toUpperCase();
  const songsRef = ref(db, `rooms/${formattedCode}/songs`);
  const newSongRef = push(songsRef);
  const songId = newSongRef.key;
  
  const songWithDefaults: Song = {
    ...songData,
    id: songId || undefined,
    timestamp: songData.timestamp || Date.now(),
    votos: songData.votos ?? 0,
    solicitado_por: songData.solicitado_por || 'Invitado',
    orden: songData.orden ?? 0
  };
  
  await set(newSongRef, songWithDefaults);
  return songId || '';
}

/**
 * Actualiza el estado de una canción ('pendiente' | 'reproduciendo' | 'reproducida')
 */
export async function updateSongStatus(
  roomCode: string,
  songId: string,
  estado: SongEstado
): Promise<void> {
  const formattedCode = roomCode.toUpperCase();
  const songRef = ref(db, `rooms/${formattedCode}/songs/${songId}`);
  await update(songRef, { estado });
}

/**
 * Elimina una canción de la cola de la sala
 */
export async function removeSongFromQueue(roomCode: string, songId: string): Promise<void> {
  const formattedCode = roomCode.toUpperCase();
  const songRef = ref(db, `rooms/${formattedCode}/songs/${songId}`);
  await remove(songRef);
}

/**
 * Incrementa o decrementa atómicamente los votos de una canción
 */
export async function voteSong(roomCode: string, songId: string, delta: number): Promise<void> {
  const formattedCode = roomCode.toUpperCase();
  const votosRef = ref(db, `rooms/${formattedCode}/songs/${songId}/votos`);
  
  await runTransaction(votosRef, (currentVotos) => {
    return (currentVotos || 0) + delta;
  });
}

/**
 * Cambia manualmente el valor de orden/prioridad de una canción (para subir o bajar de lugar)
 */
export async function updateSongPriority(roomCode: string, songId: string, newOrden: number): Promise<void> {
  const formattedCode = roomCode.toUpperCase();
  const songRef = ref(db, `rooms/${formattedCode}/songs/${songId}`);
  await update(songRef, { orden: newOrden });
}

/**
 * Reinserta una canción del historial de vuelta a la cola de pendientes
 */
export async function reinsertSongToQueue(roomCode: string, songId: string): Promise<void> {
  const formattedCode = roomCode.toUpperCase();
  const songRef = ref(db, `rooms/${formattedCode}/songs/${songId}`);
  await update(songRef, {
    estado: 'pendiente',
    timestamp: Date.now(),
    votos: 0,
    orden: 0
  });
}

/**
 * Retrocede a la canción anterior del historial haciéndola activa,
 * y coloca la canción actualmente en reproducción (si existe) de vuelta en pendientes.
 */
export async function playPreviousSong(
  roomCode: string,
  currentSongId?: string,
  previousSongId?: string
): Promise<void> {
  if (!previousSongId) return;
  const formattedCode = roomCode.toUpperCase();
  const updates: Record<string, any> = {};

  if (currentSongId) {
    updates[`rooms/${formattedCode}/songs/${currentSongId}/estado`] = 'pendiente';
  }
  updates[`rooms/${formattedCode}/songs/${previousSongId}/estado`] = 'reproduciendo';

  await update(ref(db), updates);
}


/**
 * Suscribe un callback a los cambios en la cola de canciones de una sala en tiempo real.
 * Ordena automáticamente la cola por votos (descendente) y luego por orden/timestamp.
 */
export function subscribeToQueue(
  roomCode: string,
  callback: (songs: Song[]) => void
): Unsubscribe {
  const formattedCode = roomCode.toUpperCase();
  const songsRef = ref(db, `rooms/${formattedCode}/songs`);
  
  return onValue(songsRef, (snapshot) => {
    const val = snapshot.val();
    if (!val) {
      callback([]);
      return;
    }
    
    const songsList: Song[] = Object.entries(val).map(([key, data]) => {
      const item = data as Song;
      return {
        ...item,
        id: key,
        votos: item.votos ?? 0,
        orden: item.orden ?? 0,
        solicitado_por: item.solicitado_por || 'Invitado'
      };
    });
    
    // Clasificar y ordenar:
    // 1. Canción 'reproduciendo' primero
    // 2. Canciones 'pendiente' ordenadas por votos (descendente) y luego por orden (descendente) / timestamp (ascendente)
    // 3. Canciones 'reproducida' al final
    songsList.sort((a, b) => {
      // Prioridad por estado
      const statePriority = { reproduciendo: 0, pendiente: 1, reproducida: 2 };
      const priorityDiff = statePriority[a.estado] - statePriority[b.estado];
      if (priorityDiff !== 0) return priorityDiff;

      if (a.estado === 'pendiente' && b.estado === 'pendiente') {
        // Ordenar por votos (mayor número de votos primero)
        const votosDiff = (b.votos || 0) - (a.votos || 0);
        if (votosDiff !== 0) return votosDiff;

        // Si los votos son iguales, ordenar por orden de prioridad asignado manualmente (mayor orden primero)
        const ordenDiff = (b.orden || 0) - (a.orden || 0);
        if (ordenDiff !== 0) return ordenDiff;

        // Finalmente por timestamp de creación (más antiguo primero)
        return (a.timestamp || 0) - (b.timestamp || 0);
      }

      return (a.timestamp || 0) - (b.timestamp || 0);
    });

    callback(songsList);
  });
}
