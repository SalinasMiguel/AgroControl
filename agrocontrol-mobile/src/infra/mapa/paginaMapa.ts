import type { Mapa } from "../../models/gestion";
import { LEAFLET_CSS, LEAFLET_JS } from "./leaflet.generado";

// Página del mapa para el WebView. Los datos viajan como JSON con "<" escapado y se pintan como texto:
// un nombre escrito por un usuario no puede convertirse en HTML.
//
// Conversa con la pantalla nativa (src/app/remoto/mapa):
//   página → app  {t:"tocar", id}            el usuario tocó un lote
//                 {t:"forma", p:[[lat,lng]…]} cambió el borde que se está delineando (arrastre, punto nuevo o quitado)
//   app → página  editar(puntos, conDedo)      muestra el borde editable; conDedo: cada toque en el mapa agrega una esquina
//                 ponerForma(puntos)          redibuja el borde (deshacer, punto del GPS) sin avisar de vuelta
//                 terminar()                  quita el borde editable
//                 yo(lat, lng, precision)     marca dónde está el teléfono
//                 enfocar(id)                 acerca el mapa a un lote
//                 marcar(si)                  el próximo toque devuelve {t:"punto", p:[lat,lng]} (reportar un problema ahí)
//                 precargar()                 baja las imágenes de los lotes (zoom 13–17) a la caché del WebView,
//                                             avisando {t:"precarga", hechos, total}; sirven luego sin señal
export function paginaMapa(mapa: Mapa): string {
  const datos = JSON.stringify(mapa).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>${LEAFLET_CSS}
html,body,#m{height:100%;margin:0;background:#173B2A}
.etq{background:rgba(23,59,42,.78);color:#fff;border:0;border-radius:8px;padding:2px 8px;font:700 13px sans-serif;box-shadow:none}
.etq:before{display:none}.lejos .etq{display:none}
.v{background:#fff;border:3px solid #FACC15;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.vm{background:rgba(255,255,255,.75);border:2px solid #FACC15;border-radius:50%}
</style></head><body><div id="m"></div>
<script>${LEAFLET_JS}</script><script>
var d=${datos},m=L.map('m',{zoomControl:false,doubleClickZoom:false});
function avisar(x){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(x))}
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:17,attribution:'© Esri, Maxar, Earthstar Geographics'}).addTo(m);
L.control.zoom({position:'topright'}).addTo(m);
var g=L.featureGroup().addTo(m),capas={};
var C={Soya:'#4ADE80','Maíz':'#FACC15',Sorgo:'#FB923C',Trigo:'#FDE68A'};
d.parcelas.forEach(function(p){if(p.latitud===null)return;var c=C[p.cultivo]||'#FFFFFF';
var s=p.contorno?L.polygon(p.contorno,{color:c,weight:3,fillOpacity:.18}):L.circleMarker([p.latitud,p.longitud],{color:c,radius:11});
s.bindTooltip(p.codigo,{permanent:true,direction:'center',className:'etq'});
s.on('click',function(e){L.DomEvent.stop(e);if(marcando){avisar({t:'punto',p:[e.latlng.lat,e.latlng.lng]});return}if(!edit){avisar({t:'tocar',id:p.id});window.enfocar(p.id)}});s.addTo(g);capas[p.id]=s});
d.incidencias.forEach(function(i){var k=L.circleMarker([i.latitud,i.longitud],{color:'#fff',fillColor:'#DC2626',fillOpacity:1,weight:2,radius:9});
var e=document.createElement('div'),t=document.createElement('b'),q=document.createElement('div');t.textContent=i.tipo;q.textContent=i.descripcion;e.append(t,q);k.bindPopup(e).addTo(g)});
function lejos(){m.getContainer().classList.toggle('lejos',m.getZoom()<14)}m.on('zoomend',lejos);
var abajo=[0,Math.round(window.innerHeight*.4)];// el panel de la app tapa la parte de abajo
if(g.getLayers().length)m.fitBounds(g.getBounds(),{maxZoom:16,paddingTopLeft:[24,24],paddingBottomRight:abajo});else m.setView([-17.4,-63.2],10);lejos();
var marcando=false;
m.on('click',function(e){if(marcando){avisar({t:'punto',p:[e.latlng.lat,e.latlng.lng]});return}if(!edit)avisar({t:'tocar',id:null})});
window.marcar=function(si){marcando=si;m.getContainer().style.cursor=si?'crosshair':''};

var edit=null,capaEd=L.layerGroup().addTo(m),dedo=false,yoM=null,yoC=null;
function dibujar(p){capaEd.clearLayers();edit=p;if(!p)return;
 var poli=L.polygon(p,{color:'#FACC15',weight:3,dashArray:'8 6',fillOpacity:.15}).addTo(capaEd),act=p.map(function(x){return L.latLng(x[0],x[1])});
 function cambio(n){avisar({t:'forma',p:n})}
 p.forEach(function(x,i){var mk=L.marker(x,{draggable:true,icon:L.divIcon({className:'v',iconSize:[26,26]})}).addTo(capaEd);
  mk.on('drag',function(e){act[i]=e.target.getLatLng();poli.setLatLngs(act)});
  mk.on('dragend',function(){cambio(act.map(function(l){return[l.lat,l.lng]}))});
  mk.on('dblclick contextmenu',function(e){L.DomEvent.stop(e);if(p.length>3||dedo)cambio(p.filter(function(_,j){return j!==i}))})});
 if(p.length>=3)p.forEach(function(a,i){var b=p[(i+1)%p.length],md=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  L.marker(md,{icon:L.divIcon({className:'vm',iconSize:[18,18]})}).on('click',function(e){L.DomEvent.stop(e);var n=p.slice();n.splice(i+1,0,md);cambio(n)}).addTo(capaEd)})}
m.on('click',function(e){if(edit&&dedo)avisar({t:'forma',p:edit.concat([[e.latlng.lat,e.latlng.lng]])})});
window.editar=function(p,conDedo){dedo=conDedo;dibujar(p);if(p.length>2)m.fitBounds(L.polygon(p).getBounds(),{paddingTopLeft:[30,30],paddingBottomRight:abajo})};
window.ponerForma=function(p){dibujar(p)};
window.terminar=function(){dibujar(null)};
window.precargar=function(){if(!g.getLayers().length)return;var b=g.getBounds().pad(.25),u=[];
 for(var z=13;z<=17;z++){var n=Math.pow(2,z),tx=function(l){return Math.floor((l+180)/360*n)},
  ty=function(a){var r=a*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)};
  for(var x=tx(b.getWest());x<=tx(b.getEast());x++)for(var y=ty(b.getNorth());y<=ty(b.getSouth());y++)
   u.push('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+x)}
 u=u.slice(0,1500);var hechos=0,i=0,total=u.length;avisar({t:'precarga',hechos:0,total:total});
 function sig(){if(i>=u.length)return;var im=new Image();im.onload=im.onerror=function(){hechos++;
  if(hechos%25===0||hechos===total)avisar({t:'precarga',hechos:hechos,total:total});sig()};im.src=u[i++]}
 for(var k=0;k<6;k++)sig()};
window.enfocar=function(id){var s=capas[id];if(!s)return;if(s.getBounds)m.fitBounds(s.getBounds(),{paddingTopLeft:[30,30],paddingBottomRight:abajo});else m.setView(s.getLatLng(),16)};
window.yo=function(a,b,pr){var ll=[a,b];if(!yoM){yoC=L.circle(ll,{radius:pr||10,color:'#3B82F6',weight:1,fillOpacity:.15}).addTo(m);yoM=L.circleMarker(ll,{radius:8,color:'#fff',weight:3,fillColor:'#3B82F6',fillOpacity:1}).addTo(m)}
 else{yoM.setLatLng(ll);yoC.setLatLng(ll);yoC.setRadius(pr||10)}if(m.getZoom()<17)m.setView(ll,17);else m.panTo(ll)};
</script></body></html>`;
}
