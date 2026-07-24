export type SongEstado = 'pendiente' | 'reproduciendo' | 'reproducida';
export type SongOrigen = 'usuario' | 'automatico';

export interface Song {
  id?: string;
  id_cancion: string;
  titulo: string;
  estado: SongEstado;
  origen: SongOrigen;
  timestamp?: number;
  votos?: number;
  solicitado_por?: string;
  orden?: number;
}

export type RoomTipo = 'tradicional' | 'sincronizada';

export interface Room {
  code: string;
  createdAt: number;
  status: 'active' | 'closed';
  tipoSala?: RoomTipo;
  songs?: Record<string, Song>;
}

