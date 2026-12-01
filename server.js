require('dotenv').config();
const fs = require('fs');
const express = require('express');
const app = express();
const PORT = 3000;
const API_KEY = process.env.TMDB_API_KEY;

app.use(express.static(__dirname));
app.use(express.json());

const cache = new Map();
const fontesVideo = new Map();
const arquivoFontes = __dirname + '/fontes.json';
try {
  const guardadas = JSON.parse(fs.readFileSync(arquivoFontes, 'utf8'));
  Object.entries(guardadas).forEach(([k,v]) => fontesVideo.set(k,v));
} catch (e) {
  fs.writeFileSync(arquivoFontes, '{}');
}

async function tmdb(endpoint) {
  if (!API_KEY) throw new Error('Chave TMDB não configurada');

  const cached = cache.get(endpoint);
  if (cached && Date.now() - cached.time < 300000) {
    return cached.data;
  }

  const url = new URL('https://api.themoviedb.org/3' + endpoint);
  url.searchParams.set('api_key', API_KEY);
  url.searchParams.set('language', 'pt-PT');

  const response = await fetch(url);
  if (!response.ok) throw new Error('TMDB: ' + response.status);

  const data = await response.json();
  cache.set(endpoint, { data, time: Date.now() });
  return data;
}

app.get('/api/hoje', async (req, res) => {
  try {
    const data = await tmdb('/trending/all/day');
    res.json(data);
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar tendências.' });
  }
});

app.get('/api/populares', async (req, res) => {
  try {
    const data = await tmdb('/movie/popular');
    res.json(data);
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar populares.' });
  }
});

app.get('/api/pesquisar', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);

    if (!q) return res.json({ results: [] });

    const data = await tmdb(
      `/search/multi?query=${encodeURIComponent(q)}&include_adult=false&page=${page}`
    );

    res.json(data);
  } catch {
    res.status(500).json({ erro: 'Erro na pesquisa.' });
  }
});

app.get('/api/detalhes/:tipo/:id', async (req, res) => {
  try {
    const { tipo, id } = req.params;
    if (!['movie', 'tv'].includes(tipo)) {
      return res.status(400).json({ erro: 'Tipo inválido.' });
    }

    const data = await tmdb(`/${tipo}/${id}`);
    res.json(data);
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar detalhes.' });
  }
});

app.get('/api/fontes/:tipo/:id', async (req, res) => {
  try {
    const { tipo, id } = req.params;

    if (!['movie', 'tv'].includes(tipo)) {
      return res.status(400).json({ erro: 'Tipo inválido.' });
    }

    const data = await tmdb(`/${tipo}/${id}/watch/providers`);

    const grupos = {
      streaming: new Map(),
      aluguer: new Map(),
      compra: new Map()
    };

    for (const [pais, country] of Object.entries(data.results || {})) {
      const categorias = [
        ['streaming', country.flatrate || []],
        ['aluguer', country.rent || []],
        ['compra', country.buy || []]
      ];

      for (const [categoria, providers] of categorias) {
        for (const p of providers) {
          const lista = grupos[categoria];

          if (!lista.has(p.provider_id)) {
            lista.set(p.provider_id, {
              provider_id: p.provider_id,
              provider_name: p.provider_name,
              logo_path: p.logo_path,
              paises: []
            });
          }

          const item = lista.get(p.provider_id);

          if (!item.paises.includes(pais)) {
            item.paises.push(pais);
          }
        }
      }
    }

    res.json({
      streaming: [...grupos.streaming.values()],
      aluguer: [...grupos.aluguer.values()],
      compra: [...grupos.compra.values()]
    });

  } catch (erro) {
    console.log('ERRO FONTES:', erro.message);
    res.status(500).json({ erro: 'Erro ao consultar plataformas.' });
  }
});

app.get('/api/generos/:tipo', async (req, res) => {
  try {
    const tipo = req.params.tipo;
    if (!['movie', 'tv'].includes(tipo)) {
      return res.status(400).json({ erro: 'Tipo inválido.' });
    }
    res.json(await tmdb(`/genre/${tipo}/list`));
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar géneros.' });
  }
});

app.get('/api/genero/:tipo/:id', async (req, res) => {
  try {
    const { tipo, id } = req.params;
    if (!['movie', 'tv'].includes(tipo)) {
      return res.status(400).json({ erro: 'Tipo inválido.' });
    }
    res.json(await tmdb(`/discover/${tipo}?with_genres=${id}&sort_by=popularity.desc`));
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar género.' });
  }
});


app.get('/api/temporadas/:id', async (req,res) => {
  try { res.json(await tmdb('/tv/' + req.params.id)); }
  catch { res.status(500).json({erro:'Erro ao carregar temporadas.'}); }
});

app.get('/api/episodios/:id/:temporada', async (req,res) => {
  try { res.json(await tmdb('/tv/' + req.params.id + '/season/' + req.params.temporada)); }
  catch (erro) { console.log('ERRO EPISODIOS:', erro.message); res.status(500).json({erro: erro.message}); }
});

app.get("/api/fonte/:tipo/:id",(req,res)=>{const k=req.params.tipo+"/"+req.params.id;res.json({fonte:fontesVideo.get(k)||null});});
app.get("/api/episodio-fonte/:id/:temporada/:episodio",(req,res)=>{const k="episode/"+req.params.id+"/"+req.params.temporada+"/"+req.params.episodio;res.json({fonte:fontesVideo.get(k)||null});});
app.post("/api/episodio-fonte/:id/:temporada/:episodio",(req,res)=>{const k="episode/"+req.params.id+"/"+req.params.temporada+"/"+req.params.episodio;const url=req.body.url;if(typeof url!=="string"||!/^https?:\/\//i.test(url))return res.status(400).json({erro:"URL inválido"});fontesVideo.set(k,url);fs.writeFileSync(arquivoFontes,JSON.stringify(Object.fromEntries(fontesVideo),null,2));res.json({ok:true});});
app.post("/api/fonte/:tipo/:id",(req,res)=>{const t=req.params.tipo;const id=req.params.id;const url=req.body.url;if(!["movie","tv"].includes(t))return res.status(400).json({erro:"Tipo inválido"});if(typeof url!=="string"||!/^https?:\/\//i.test(url))return res.status(400).json({erro:"URL inválido"});fontesVideo.set(t+"/"+id,url);fs.writeFileSync(arquivoFontes,JSON.stringify(Object.fromEntries(fontesVideo),null,2));res.json({ok:true});});

const pastaDownloads = require('path').join(__dirname, 'downloads');
fs.mkdirSync(pastaDownloads, { recursive: true });

app.use('/downloads', express.static(pastaDownloads, {
  setHeaders(res, filePath) {
    const nome = require('path').basename(filePath);
    res.setHeader('Content-Disposition', 'attachment; filename="' + nome + '"');
  }
}));


app.get('/api/episodio-download/:id/:temporada/:episodio', (req, res) => {
  const { id, temporada, episodio } = req.params;

  if (![id, temporada, episodio].every(v => /^\d+$/.test(v))) {
    return res.status(400).json({ erro: 'Identificação inválida.' });
  }

  const nome = `${id}-${temporada}-${episodio}.mp4`;
  const ficheiro = require('path').join(pastaDownloads, nome);

  if (!fs.existsSync(ficheiro)) {
    return res.status(404).json({
      erro: 'Ficheiro de download ainda não disponível.'
    });
  }

  res.json({ ok: true, url: '/downloads/' + nome });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('CINE FLIX ativo na porta ' + PORT);
});
