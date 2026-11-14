const fs = require('fs');
const file = 'server.js';
let s = fs.readFileSync(file, 'utf8');

const a = s.indexOf("app.get('/api/fontes/:tipo/:id'");
const b = s.indexOf("app.get('/api/generos/:tipo'", a);

if (a < 0 || b < 0) {
  console.log('ERRO: não encontrei o início ou o fim da rota.');
  process.exit(1);
}

const nova = String.raw`app.get('/api/fontes/:tipo/:id', async (req, res) => {
  try {
    const { tipo, id } = req.params;
    if (!['movie', 'tv'].includes(tipo)) {
      return res.status(400).json({ erro: 'Tipo inválido.' });
    }

    const data = await tmdb('/' + tipo + '/' + id + '/watch/providers');
    const grupos = {
      streaming: new Map(),
      aluguer: new Map(),
      compra: new Map()
    };

    for (const [pais, country] of Object.entries(data.results || {})) {
      const listas = [
        ['streaming', country.flatrate || []],
        ['aluguer', country.rent || []],
        ['compra', country.buy || []]
      ];

      for (const [categoria, providers] of listas) {
        for (const provider of providers) {
          const pid = provider.provider_id;
          if (!grupos[categoria].has(pid)) {
            grupos[categoria].set(pid, { ...provider, paises: [] });
          }
          const item = grupos[categoria].get(pid);
          if (!item.paises.includes(pais)) item.paises.push(pais);
        }
      }
    }

    const converter = grupo => [...grupo.values()];
    const streaming = converter(grupos.streaming);
    const aluguer = converter(grupos.aluguer);
    const compra = converter(grupos.compra);

    res.json({
      streaming,
      aluguer,
      compra,
      results: [...streaming, ...aluguer, ...compra],
      totalPaises: Object.keys(data.results || {}).length
    });
  } catch (erro) {
    console.log('ERRO FONTES:', erro.message);
    res.status(500).json({ erro: 'Erro ao consultar plataformas.' });
  }
});

`;

fs.writeFileSync(file, s.slice(0, a) + nova + s.slice(b));
console.log('ROTA ATUALIZADA!');
