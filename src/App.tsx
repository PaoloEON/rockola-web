import { useState } from 'react';
import { HomeView } from './screens/HomeView';
import { HostView } from './screens/HostView';
import { GuestView } from './screens/GuestView';

export default function App() {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [role, setRole] = useState<'host' | 'guest' | null>(null);
  const [userName, setUserName] = useState<string>('Invitado');

  const handleStartSession = (code: string, userRole: 'host' | 'guest', name: string) => {
    setRoomCode(code.toUpperCase());
    setRole(userRole);
    setUserName(name || (userRole === 'host' ? 'Anfitrión' : 'Invitado'));
  };

  const handleLeaveRoom = () => {
    setRoomCode(null);
    setRole(null);
  };

  // Renderizado condicional según estado de la sesión
  if (roomCode && role === 'host') {
    return <HostView roomCode={roomCode} onLeaveRoom={handleLeaveRoom} />;
  }

  if (roomCode && role === 'guest') {
    return <GuestView roomCode={roomCode} userName={userName} onLeaveRoom={handleLeaveRoom} />;
  }

  return <HomeView onStartSession={handleStartSession} />;
}
