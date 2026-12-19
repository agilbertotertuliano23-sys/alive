import { fmtTempo, fmtRitmo, fmtNum } from '../calc.js'
import { leitura, cronometro } from '../cronometro.js'

export function dados(s) {
  if(!s) return {tempo:'0:00',preciso:'0:00,00',km:'0,00',ritmo:'--:--',outro:'',vel:0,pausa:false,parcial:0}
  const {mov:ativo,total,principal}=leitura(s)
  const r=s.reg, n=r.parciais.length
  const ultima=r.voltas?.at(-1)
  const metros=r.dist-n*r.trecho_m, segundos=r.movimento-r.marcaT
  const mov=s.relogio==='movimento'
  return {
    tempo:fmtTempo(Math.floor(mov?ativo:total)),preciso:principal,
    nome:mov?'EM MOVIMENTO':'DECORRIDO',
    volta:ultima ? 'Volta '+(ultima.n+1)+'   '+cronometro(ativo-ultima.acumulado)+'    /    Anterior   '+cronometro(ultima.tempo) : '',
    outro:(mov?'Total ':'Em movimento ')+fmtTempo(Math.floor(mov?total:ativo)),
    km:fmtNum(r.dist/1000,2), parcial:n,
    ritmo:fmtRitmo(metros>=1&&segundos>0 ? segundos*1000/metros : r.parciais.at(-1)?.ritmo),
    vel:r.pausado?0:s.velReal,pausa:r.pausado,auto:r.pausaAtual?.motivo==='automatica',
    aviso:s.gps?.erro || (s.fonte==='gps'&&!s.gps.ultimo?'Buscando GPS…':s.anuncio),
  }
}

// A imagem e as coordenadas do detector usam o mesmo corte central 9:16.
export function recorte(w,h) {
  const escala=Math.max(720/w,1280/h)
  return {x:(720-w*escala)/2,y:(1280-h*escala)/2,w:w*escala,h:h*escala}
}
export function palmas(maos,area,espelho) {
  const resultado=[]
  for(const m of maos) {
    const dist=i=>Math.hypot((m[i].x-m[0].x)*area.w,(m[i].y-m[0].y)*area.h)
    if([8,12,16,20].filter(i=>dist(i)>dist(i-2)*1.13).length<3) continue
    const media=k=>[0,5,9,13,17].reduce((s,i)=>s+m[i][k],0)/5
    const x=area.x+media('x')*area.w
    resultado.push([espelho?720-x:x,area.y+media('y')*area.h])
  }
  return resultado
}

export function encontro(palmas,pontos,acertos,raio=100) {
  const hits=[]
  for (const [x,y] of palmas) {
    const i=pontos.findIndex((p,j)=>p&&!acertos[j]&&!hits.includes(j)&&Math.hypot(x-p.alvo[0],y-p.alvo[1])<raio)
    if(i>=0) hits.push(i)
  }
  return hits
}

export function largada(agora,partida,ativo) {
  if(ativo) return 'corrida'
  if(partida==null) return 'palmas'
  return agora>=partida?'largou':Math.ceil((partida-agora)/1000)
}

export async function detector() {
  const base=new URL('../../assets/vendor/maos/',import.meta.url)
  const { HandLandmarker }=await import('../../assets/vendor/maos/vision_bundle.mjs')
  const arquivo=nome=>new URL(nome,base).href
  return HandLandmarker.createFromOptions({
    wasmLoaderPath:arquivo('vision_wasm_internal.js'),wasmBinaryPath:arquivo('vision_wasm_internal.wasm')
  },{
    baseOptions:{modelAssetPath:arquivo('hand_landmarker.task'),delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minTrackingConfidence:.5
  })
}
