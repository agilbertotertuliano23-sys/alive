import { medirCorpo } from './formacao.js'

function tela(w,h) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d')
}

// A análise usa o mesmo enquadramento da imagem gravada, em resolução menor.
// A máscara recorta apenas a camada da dupla, mantendo o corredor na frente.
export async function criarRastreador() {
  const { PoseLandmarker }=await import('../../assets/vendor/maos/vision_bundle.mjs')
  const arq=n=>new URL('../../assets/vendor/maos/'+n,import.meta.url).href
  const pose=await PoseLandmarker.createFromOptions({
    wasmLoaderPath:arq('vision_wasm_internal.js'),wasmBinaryPath:arq('vision_wasm_internal.wasm')
  },{
    baseOptions:{modelAssetPath:arq('pose_landmarker_lite.task'),delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:true
  })
  const entrada=tela(216,384), mascara=tela(216,384)
  const pixels=mascara.createImageData(216,384)
  let proxima=0,ultima=-Infinity,corpo=null,recorte=false
  return {
    ler(canvas,t) {
      if(t>=proxima) {
        const inicio=performance.now()
        entrada.drawImage(canvas,0,0,216,384)
        pose.detectForVideo(entrada.canvas,t,resultado=>{
          const medida=medirCorpo(resultado.landmarks[0])
          if(!medida) return
          ultima=t
          corpo=medida
          const m=resultado.segmentationMasks?.[0]
          recorte=!!m && m.width===216 && m.height===384
          if(!recorte) return
          const mapa=m.getAsFloat32Array()
          for(let j=0;j<mapa.length;j++) pixels.data[j*4+3]=(mapa[j]-.22)*650
          mascara.putImageData(pixels,0,0)
        })
        proxima=t+Math.max(110,Math.min(350,4*(performance.now()-inicio)))
      }
      return {corpo:t-ultima<650?corpo:null,mascara:recorte&&t-ultima<360?mascara.canvas:null}
    },
    fechar(){pose.close()}
  }
}
