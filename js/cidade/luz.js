// As cores da maquete já estão em sRGB. Os materiais escrevem direto na tela.
export const vertice = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position, tinta, detalhe;
out vec3 cor, info, mundo;
void main() {
  cor=tinta; info=detalhe; mundo=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

export const cidade = `
precision highp float;
in vec3 cor, info, mundo;
out vec4 saida;
float ruido(vec2 p) { return fract(sin(dot(p,vec2(21.47,74.39)))*2319.2); }
void main(){
  vec3 c=cor;
  if (info.x>.5) {
    vec2 p=info.yz*vec2(1.2,1.1);
    vec2 v=abs(fract(p)-.5);
    float a=max(.025,fwidth(p.y)*.5);
    float vidros=(1.-smoothstep(.21-a,.21+a,v.x))*(1.-smoothstep(.14-a,.14+a,v.y));
    float luz=ruido(floor(p)+floor(mundo.xz)*.2);
    c+=vidros*(luz>.92 ? vec3(.27,.23,.15) : vec3(.012,.028,.047));
  }
  c+=(ruido(gl_FragCoord.xy)-.5)*.012;
  saida=vec4(c,1.);
}`;

export const caminho = `
precision highp float;
in vec3 info, mundo;
uniform float cursor, tempo, foco, previa;
uniform vec4 finais, concluidas;
out vec4 saida;
void main(){
  float d=abs(info.x), f=info.y;
  float feita=f<=finais.x?concluidas.x:f<=finais.y?concluidas.y:f<=finais.z?concluidas.z:concluidas.w;
  float intensidade=max(feita,mix(.32,.95,previa));
  intensidade*=mix(.34,1.,foco);
  float frente=cursor<0.?0.:1.-smoothstep(.0,.07,abs(cursor-f));
  float rastro=cursor<0.?0.:1.-smoothstep(cursor,cursor+.006,f);
  float brilho=max(intensidade,rastro*.99);
  float pulso=.5+.5*cos(f*46.-tempo*2.8);
  float aa=max(.003,fwidth(d)*.56);
  float fio=1.-smoothstep(.073-aa,.073+aa,d);
  float halo=exp(-d*4.6)*.46+exp(-d*13.)*.36;
  vec3 luz=mix(vec3(.69,.99,.08),vec3(.87,1.,.27),feita);
  vec3 linha=mix(luz,vec3(.96,1.,.72),.31+frente*.69);
  float a=clamp(fio+halo*(.75+.19*pulso+frente),0.,1.)*(1.-smoothstep(.8,1.,d));
  saida=vec4(mix(luz,linha,fio),a*brilho);
}`;
