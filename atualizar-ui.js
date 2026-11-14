const fs = require('fs');
const file = 'script.js';
let s = fs.readFileSync(file, 'utf8');

const a = s.indexOf('async function carregarFontes(');
const b = s.indexOf('function fecharModal()', a);

if (a < 0 || b < 0) {
  console.log('ERRO: não encontrei a função.');
  process.exit(1);
}

const nova = `async function carregarFontes(type,id){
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

`;

fs.writeFileSync(file,s.slice(0,a)+nova+s.slice(b));
console.log('INTERFACE ATUALIZADA!');
