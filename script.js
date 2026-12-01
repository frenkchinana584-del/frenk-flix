
const IMAGE='https://image.tmdb.org/t/p/w500';
const topToday=document.getElementById('topToday');
const topPopular=document.getElementById('topPopular');
const modal=document.getElementById('modal');
const modalContent=document.getElementById('modalContent');
let searchTerm='';
let searchPage=1;
let searchMode=false;
let favorites=JSON.parse(localStorage.getItem('frenkFavorites')||'[]');
let history=JSON.parse(localStorage.getItem('frenkHistory')||'[]');

async function api(url){
  const r=await fetch(url);
  if(!r.ok) throw new Error('Não foi possível carregar os dados.');
  return r.json();
}

function tipo(item){
  return item.media_type==='tv'||item.name?'tv':'movie';
}
function titulo(item){
  return item.title||item.name||'Sem título';
}
function cartoes(lista,elemento){
  elemento.innerHTML='';
  if(!lista.length){elemento.innerHTML='<p class="empty">Nenhum conteúdo encontrado.</p>';return;}
  lista.forEach(item=>{
    if(!item.poster_path)return;
    const card=document.createElement('article');
    card.className='card';
    const img=document.createElement('img');
    img.src=IMAGE+item.poster_path;
    img.alt=titulo(item);
    img.loading='lazy';
    const h=document.createElement('h3');
    h.textContent=titulo(item);
    const p=document.createElement('p');
    p.textContent=(item.release_date||item.first_air_date||'').slice(0,4);
    card.append(img,h,p);
    card.onclick=()=>abrirDetalhes(item);
    elemento.appendChild(card);
  });
}
async function carregar(){
  try{
    const [a,b]=await Promise.all([api('/api/hoje'),api('/api/populares')]);
    cartoes(a.results||[],topToday);
    cartoes(b.results||[],topPopular);
  }catch(e){
    topToday.innerHTML='<p class="empty">'+e.message+'</p>';
  }
}
async function abrirDetalhes(item){
  const id=item.id;
  const type=tipo(item);

  modal.hidden=false;
  modalContent.innerHTML='<p>A carregar detalhes...</p>';

  history.unshift({
    id,type,title:titulo(item),poster:item.poster_path
  });
  history=history.slice(0,50);
  localStorage.setItem('frenkHistory',JSON.stringify(history));

  try{
    const d=await api(`/api/detalhes/${type}/${id}`);
    const date=d.release_date||d.first_air_date||'';
    const saved=favorites.some(x=>x.id===id&&x.type===type);
    const backdrop=d.backdrop_path
      ? `https://image.tmdb.org/t/p/original${d.backdrop_path}`
      : '';

    modalContent.innerHTML=`
      <div class="detail-header"
        style="--detail-bg:url('${backdrop}')">
        ${d.poster_path
          ? `<img src="${IMAGE+d.poster_path}" alt="Poster">`
          : ''}
        <h2 class="detail-title"></h2>
        <div class="detail-tags">
          <span>${date.slice(0,4)||'Ano desconhecido'}</span>
          <span>⭐ ${d.vote_average?d.vote_average.toFixed(1):'Sem avaliação'}</span>
          <span>${type==='tv'?'SÉRIE':'FILME'}</span>
        </div>
        <p class="detail-text"></p>
      </div>

      <div class="detail-extra">
        <h3>GÉNEROS</h3>
        <div class="detail-tags" id="detailGenres"></div>
        <div class="detail-buttons">
          <button class="action" id="fav">
            ${saved?'REMOVER DOS FAVORITOS':'ADICIONAR AOS FAVORITOS'}
          </button>
          <button class="action" id="openPlayer">
            ASSISTIR AGORA
          </button>
        </div>
        ${type==='tv'?'<div id="seasons"></div>':''}
        <div id="providers"></div>
      </div>`;

    modalContent.querySelector('.detail-title').textContent=titulo(d);
    modalContent.querySelector('.detail-text').textContent=
      d.overview||'Sinopse não disponível.';

    const genres=document.getElementById('detailGenres');
    (d.genres||[]).forEach(g=>{
      const tag=document.createElement('span');
      tag.textContent=g.name;
      genres.appendChild(tag);
    });

    document.getElementById('fav').onclick=()=>
      alternarFavorito({
        id,type,title:titulo(d),poster:d.poster_path
      });

document.getElementById("openPlayer").onclick=async()=>{
  if(type==='tv'){
    alert('Para assistir a uma série, abre primeiro a temporada e escolhe um episódio.');
    return;
  }

  try{
    const resposta=await fetch('/api/fonte/'+type+'/'+id);
    const dados=await resposta.json();

    if(!dados.fonte){
      alert('Ainda não existe uma fonte de vídeo autorizada para este conteúdo.');
      return;
    }

    const params=new URLSearchParams({
      src:dados.fonte,
      title:titulo(d),
      id:String(id),
      type:type
    });

    location.href='player.html?'+params.toString();

  }catch(e){
    alert('Não foi possível consultar a fonte de vídeo.');
  }
};

    if(type==='tv') carregarTemporadas(id);

  }catch(e){
    modalContent.innerHTML=
      '<p class="empty">Não foi possível carregar os detalhes.</p>';
  }
}

async function carregarTemporadas(id){
  const box = document.getElementById('seasons');
  if(!box) return;
  box.innerHTML = '<h3>TEMPORADAS</h3><p>A carregar...</p>';
  try{
    const serie = await api('/api/temporadas/' + id);
    box.innerHTML = '<h3>TEMPORADAS</h3>';
    (serie.seasons || []).forEach(t=>{
      const btn = document.createElement('button');
      btn.className = 'action';
      btn.textContent = t.name;
      btn.onclick = ()=>carregarEpisodios(id,t.season_number,box);
      box.appendChild(btn);
    });
  }catch(e){
    box.textContent = 'Não foi possível carregar as temporadas.';
  }
}
async function carregarEpisodios(id,temporada,box){
  box.innerHTML = '<h3>TEMPORADA ' + temporada + '</h3><p>A carregar episódios...</p>';
  try {
    const data = await api('/api/episodios/' + id + '/' + temporada);
    box.innerHTML = '<h3>TEMPORADA ' + temporada + '</h3>';

    (data.episodes || []).forEach(ep => {
      const linha = document.createElement('div');
      linha.className = 'episode-row';

      const img = document.createElement('img');
      img.className = 'episode-thumb';
      img.src = ep.still_path ? IMAGE + ep.still_path : '';
      img.alt = ep.name || 'Episódio';

      const nome = document.createElement('span');
      nome.className = 'episode-name';
      nome.textContent = 'EP ' + temporada + 'x' + ep.episode_number;

      const visto = document.createElement('button');
      visto.textContent = '👁️';
      visto.title = 'Marcar como visto';
      visto.onclick = () => {
        const chave = 'visto-' + id + '-' + temporada + '-' + ep.episode_number;
        const estado = localStorage.getItem(chave) === 'sim';
        localStorage.setItem(chave, estado ? 'nao' : 'sim');
        visto.classList.toggle('watched', !estado);
      };
      if(localStorage.getItem('visto-' + id + '-' + temporada + '-' + ep.episode_number) === 'sim') {
        visto.classList.add('watched');
      }

      const cast = document.createElement('button');
      cast.textContent = '📺';
      cast.title = 'Transmitir quando suportado';
      cast.onclick = () => alert('A transmissão depende de uma fonte compatível e de um dispositivo de TV disponível.');

      const download = document.createElement('button');
      download.textContent = '⬇️';
      download.title = 'Descarregar quando autorizado';
download.onclick = () => descarregarEpisodio(id, temporada, ep.episode_number, ep.name);
      const servidores = document.createElement('button');
      servidores.textContent = '🔽';
      servidores.title = 'Consultar fontes oficiais';
servidores.onclick = async () => {
  try {
    const endpoint = '/api/episodio-fonte/' +
      id + '/' + temporada + '/' + ep.episode_number;

    const resposta = await fetch(endpoint);
    const dados = await resposta.json();

    let fonte = dados.fonte;

    if (!fonte) {
      fonte = prompt(
        'Introduz o link directo de um vídeo autorizado para este episódio:'
      );

      if (!fonte) return;

      if (!/^https?:\/\//i.test(fonte)) {
        alert('Link inválido.');
        return;
      }

      const guardar = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url: fonte})
      });

      if (!guardar.ok) {
        alert('Não foi possível guardar a fonte.');
        return;
      }
    }

    const params = new URLSearchParams({
      src: fonte,
      title: ep.name,
      id: String(id),
      type: 'tv'
    });

    location.href = 'player.html?' + params.toString();

  } catch (e) {
    alert('Não foi possível carregar a fonte.');
  }
};

      linha.append(img, nome, visto, cast, download, servidores);
      box.appendChild(linha);
    });

    if(!data.episodes || !data.episodes.length) {
      box.innerHTML += '<p class="empty">Não há episódios nesta temporada.</p>';
    }
  } catch(e) {
    box.innerHTML = '<p class="empty">Não foi possível carregar os episódios.</p>';
  }
}

async function carregarFontes(type,id){
  const box=document.getElementById('providers');
  if(!box) return;
  box.innerHTML='<p>A consultar plataformas...</p>';

  try{
    const d=await api('/api/fontes/'+type+'/'+id);
    box.innerHTML='';

    const grupos=[
      ['STREAMING',d.streaming||[]],
      ['ALUGUER',d.aluguer||[]],
      ['COMPRA',d.compra||[]]
    ];

    let total=0;

    grupos.forEach(([titulo,lista])=>{
      if(!lista.length) return;
      total+=lista.length;

      const sec=document.createElement('section');
      sec.className='provider-group';

      const h=document.createElement('h3');
      h.textContent=titulo;
      sec.appendChild(h);

      lista.forEach(p=>{
        const div=document.createElement('div');
        div.className='provider';

        if(p.logo_path){
          const img=document.createElement('img');
          img.src=IMAGE+p.logo_path;
          img.alt=p.provider_name;
          div.appendChild(img);
        }

        const span=document.createElement('span');
        span.textContent=p.provider_name;
        div.appendChild(span);

        const pais=document.createElement('small');
        pais.textContent='Países: '+(p.paises||[]).join(', ');
        div.appendChild(pais);

        sec.appendChild(div);
      });

      box.appendChild(sec);
    });

    if(!total){
      box.innerHTML='<p class="empty">Não há plataformas listadas.</p>';
    }
  }catch(erro){
    box.innerHTML='<p class="empty">Não foi possível consultar as plataformas.</p>';
  }
}

function fecharModal(){modal.hidden=true;}
modal.addEventListener('click',e=>{if(e.target===modal)fecharModal();});
function alternarFavorito(item){
  const i=favorites.findIndex(x=>x.id===item.id&&x.type===item.type);
  if(i>=0)favorites.splice(i,1);else favorites.push(item);
  localStorage.setItem('frenkFavorites',JSON.stringify(favorites));
  abrirDetalhes({id:item.id,media_type:item.type,name:item.title,poster_path:item.poster});
}
function mostrarFavoritos(){
  const sec=document.getElementById('resultsSection');
  sec.hidden=false;document.getElementById('resultsTitle').textContent='OS MEUS FAVORITOS';
  cartoes(favorites.map(x=>({id:x.id,media_type:x.type,name:x.title,poster_path:x.poster})),document.getElementById('results'));
  sec.scrollIntoView({behavior:'smooth'});
}
function mostrarHistorico(){
  const sec=document.getElementById('resultsSection');
  sec.hidden=false;document.getElementById('resultsTitle').textContent='HISTÓRICO';
  cartoes(history.map(x=>({id:x.id,media_type:x.type,name:x.title,poster_path:x.poster})),document.getElementById('results'));
  sec.scrollIntoView({behavior:'smooth'});
}
async function pesquisar(mais=false){
  if(!searchTerm)return;
  if(!mais)searchPage=1;
  const sec=document.getElementById('resultsSection');
  const grid=document.getElementById('results');
  sec.hidden=false;
  document.getElementById('resultsTitle').textContent='RESULTADOS: '+searchTerm;
  if(!mais)grid.innerHTML='<p class="empty">A pesquisar...</p>';
  try{
    const d=await api(`/api/pesquisar?q=${encodeURIComponent(searchTerm)}&page=${searchPage}`);
    if(!mais)grid.innerHTML='';
    cartoesAppend(d.results||[],grid);
    const more=document.getElementById('more');
    more.hidden=searchPage>=Math.min(d.total_pages||1,10);
    more.onclick=()=>{searchPage++;pesquisar(true);};
  }catch(e){grid.innerHTML='<p class="empty">'+e.message+'</p>';}
  sec.scrollIntoView({behavior:'smooth'});
}
function cartoesAppend(lista,elemento){
  if(!lista.length&&searchPage===1){elemento.innerHTML='<p class="empty">Sem resultados.</p>';return;}
  const temp=document.createElement('div');
  cartoes(lista,temp);
  while(temp.firstChild)elemento.appendChild(temp.firstChild);
}
document.getElementById('searchButton').onclick=()=>{searchTerm=document.getElementById('searchInput').value.trim();pesquisar();};
document.getElementById('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter'){searchTerm=e.target.value.trim();pesquisar();}});
async function descobrirPorAno(){
  const tipo = document.getElementById('discoverType').value;
  const ano = document.getElementById('discoverYear').value.trim();

  if(!ano || Number(ano)<1900 || Number(ano)>2100){
    alert('Introduz um ano válido entre 1900 e 2100.');
    return;
  }

  const sec = document.getElementById('resultsSection');
  const grid = document.getElementById('results');
  const more = document.getElementById('more');

  sec.hidden = false;
  grid.innerHTML = '<p class="empty">A procurar conteúdos...</p>';
  document.getElementById('resultsTitle').textContent =
    (tipo === 'movie' ? 'FILMES DE ' : 'SÉRIES DE ') + ano;

  more.hidden = true;
  searchPage = 1;

  try{
    const d = await api(
      `/api/descobrir?tipo=${tipo}&ano=${ano}`
    );

    grid.innerHTML = '';

    const lista = (d.results || []).map(item => ({
      ...item,
      media_type: tipo
    }));

    cartoesAppend(lista, grid);

  }catch(e){
    grid.innerHTML = '<p class="empty">' + e.message + '</p>';
  }

  sec.scrollIntoView({behavior:'smooth'});
}

document.getElementById('discoverButton').onclick = descobrirPorAno;
function abrirPesquisa(){const campo=document.getElementById('searchInput');campo.focus();campo.scrollIntoView({behavior:'smooth'});}
async function carregarGeneros(){
  const sec=document.getElementById('resultsSection');
  sec.hidden=false;
  document.getElementById('resultsTitle').textContent='ESCOLHE UM GÉNERO';
  const box=document.getElementById('genres');
  box.innerHTML='A carregar géneros...';
  try{
    const d=await api('/api/generos/movie');
    box.innerHTML='';
    d.genres.forEach(g=>{
      const b=document.createElement('button');b.textContent=g.name;
      b.onclick=()=>carregarGenero(g.id,g.name);
      box.appendChild(b);
    });
    sec.scrollIntoView({behavior:'smooth'});
  }catch{box.textContent='Erro ao carregar géneros.';}
}
async function carregarGenero(id,nome){
  const sec=document.getElementById('resultsSection');
  sec.hidden=false;document.getElementById('resultsTitle').textContent=nome;
  const grid=document.getElementById('results');grid.innerHTML='A carregar...';
  try{const d=await api(`/api/genero/movie/${id}`);cartoes(d.results||[],grid);}
  catch{grid.innerHTML='Erro ao carregar género.';}
  sec.scrollIntoView({behavior:'smooth'});
}
function inicio(){
  document.getElementById('resultsSection').hidden=true;
  window.scrollTo({top:0,behavior:'smooth'});
}
carregar();
async function descarregarEpisodio(id, temporada, episodio, titulo) {
  try {
    const resposta = await fetch(
      `/api/episodio-download/${id}/${temporada}/${episodio}`
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      alert(dados.erro || 'Download indisponível.');
      return;
    }

    const link = document.createElement('a');
    link.href = dados.url;
    link.download = `${id}-${temporada}-${episodio}.mp4`;
    document.body.appendChild(link);
    link.click();
    link.remove();

  } catch (erro) {
    console.error('Erro no download:', erro);
    alert('Erro ao contactar o servidor.');
  }
}
