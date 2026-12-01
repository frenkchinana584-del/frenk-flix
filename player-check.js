const video=document.getElementById('video');
const status=document.getElementById('status');
const quality=document.getElementById('quality');
const params=new URLSearchParams(location.search);
const src=params.get('src');
const downloadUrl=params.get('downloadUrl');
const title=params.get('title');
let hls=null;

if(title) document.getElementById('title').textContent=title;

function informar(msg){status.textContent=msg;}

function carregarFonte(valor){
 if(!valor){
  informar('Nenhuma fonte de vídeo foi selecionada.');
  return;
 }
 let url;
 try{url=new URL(valor,location.href);}
 catch(e){informar('Endereço de vídeo inválido.');return;}

 if(!['http:','https:'].includes(url.protocol)){
  informar('Protocolo de vídeo não suportado.');
  return;
 }

 const hlsSource=/\.m3u8$/i.test(url.pathname);

 if(hlsSource && window.Hls && Hls.isSupported()){
  hls=new Hls();
  hls.loadSource(url.href);
  hls.attachMedia(video);

  hls.on(Hls.Events.MANIFEST_PARSED,()=>{
   informar('Vídeo HLS carregado.');
   quality.innerHTML='<option value="-1">Qualidade automática</option>';
   hls.levels.forEach((level,index)=>{
    const option=document.createElement('option');
    option.value=index;
    option.textContent=level.height
      ? level.height+'p'
      : 'Qualidade '+(index+1);
    quality.appendChild(option);
   });
  });

  hls.on(Hls.Events.ERROR,(event,data)=>{
   if(data.fatal) informar('Não foi possível reproduzir esta fonte HLS.');
  });
 }else if(hlsSource && video.canPlayType('application/vnd.apple.mpegurl')){
  video.src=url.href;
  informar('Fonte HLS carregada pelo navegador.');
 }else{
  video.src=url.href;
  informar('Fonte carregada. Pronta para reprodução.');
 }

 video.onerror=()=>informar('Erro ao carregar o vídeo. Verifica o formato e o acesso à fonte.');
}

function escolherPlayer(opcao){
 const menu=document.getElementById("modoAssistir");
 if(opcao===0){menu.hidden=true;reproduzir();}
 if(opcao===1)abrirMX();
 if(opcao===2)abrirVLC();
}

function mudarQualidade(){
 if(hls) hls.currentLevel=Number(quality.value);
}

function reproduzir(){
 if(!video.src && !hls){informar('Não existe uma fonte de vídeo carregada.');return;}
 video.play().catch(()=>informar('Não foi possível iniciar a reprodução.'));
}

function pausar(){video.pause();}

function telaCheia(){
 if(video.requestFullscreen) video.requestFullscreen();
}

function abrirMX(){
 const fonte=video.currentSrc||video.src;
 if(!fonte){informar("Nenhuma fonte disponível para o MX Player.");return;}
 const u=new URL(fonte);
 const intent="intent://"+u.host+u.pathname+u.search+"#Intent;scheme="+u.protocol.slice(0,-1)+";type=video/*;package=com.mxtech.videoplayer.ad;end";
 location.href=intent;
}

function abrirVLC(){
 const fonte=video.currentSrc||video.src;
 if(!fonte){informar('Nenhuma fonte disponível para o VLC.');return;}
 const u=new URL(fonte);
 const intent='intent://'+u.host+u.pathname+u.search+
 '#Intent;scheme='+u.protocol.slice(0,-1)+
 ';type=video/*;package=org.videolan.vlc;end';
 location.href=intent;
}

if(src) carregarFonte(src);

video.addEventListener('ended',()=>informar('Reprodução terminada.'));
