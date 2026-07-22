import express from 'express';
import cors from 'cors';
import { Innertube } from 'youtubei.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend compilado en la carpeta 'dist'
app.use(express.static(path.join(__dirname, 'dist')));

let innertube = null;

/**
 * Obtiene o crea la instancia singleton de Innertube
 */
async function getInnertube() {
  if (!innertube) {
    console.log('[InnerTube] Inicializando cliente de InnerTube API...');
    innertube = await Innertube.create();
    console.log('[InnerTube] Cliente de InnerTube inicializado con éxito.');
  }
  return innertube;
}

/**
 * Endpoint para búsqueda de videos en YouTube mediante InnerTube
 */
app.get('/api/youtube/search', async (req, res) => {
  const query = req.query.q;
  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'El parámetro "q" de búsqueda es requerido.' });
  }

  try {
    const yt = await getInnertube();
    const searchResults = await yt.search(query, { type: 'video' });
    
    const videos = searchResults.videos || [];
    
    const formattedResults = videos.slice(0, 6).map((video) => {
      const id_cancion = video.id || '';
      const titulo = video.title?.toString() || video.title?.text || 'Video de YouTube';
      const canal = video.author?.name || video.author?.toString() || 'YouTube';
      const thumbnail = video.thumbnails?.[0]?.url || `https://img.youtube.com/vi/${id_cancion}/mqdefault.jpg`;
      
      return {
        id_cancion,
        titulo,
        canal,
        thumbnail
      };
    }).filter((v) => v.id_cancion !== '');

    res.json({ items: formattedResults });
  } catch (error) {
    console.error('[InnerTube] Error al realizar la búsqueda:', error);
    res.status(500).json({ error: 'Ocurrió un error al consultar la API de InnerTube.' });
  }
});

/**
 * Redirigir cualquier otra ruta no capturada al index.html del frontend (SPA routing)
 */
app.get(/(.*)/, (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`[Rockola Backend] Servidor de InnerTube escuchando en http://localhost:${PORT}`);
});

