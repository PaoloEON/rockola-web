export interface YouTubeSearchResult {
  id_cancion: string;
  titulo: string;
  canal: string;
  thumbnail: string;
}

/**
 * Busca videos en YouTube utilizando la librería InnerTube (youtubei.js)
 * a través del servidor backend local (/api/youtube/search).
 */
export async function searchYouTube(query: string): Promise<YouTubeSearchResult[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  try {
    const url = `/api/youtube/search?q=${encodeURIComponent(cleanQuery)}`;

    const response = await fetch(url);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('InnerTube Backend API Error:', errorText);
      throw new Error(`InnerTube API error: ${response.status}`);
    }

    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error('Error al realizar búsqueda con InnerTube:', error);
    throw error;
  }
}
