// =============================================================================
// text-scale.ts — l'app segue la dimensione del testo scelta nel telefono.
// =============================================================================
// Il fattore lo calcola il nativo prima degli script della pagina: iOS
// (Dynamic Type, MainViewController) lo lascia in `window.__bbTextScale`,
// Android (scala dei caratteri, TextScalePlugin) in `window.BBTextScale.get()`.
// Qui diventa la scala del viewport, senza `width`: la pagina si impagina
// larga (schermo / scala) px CSS e poi si ingrandisce. Testo, spazi, bottoni e px scritti a mano
// crescono insieme e le regole responsive si ridispongono (un iPad può passare
// all'impaginazione da telefono): nessun testo esce dal suo contenitore.
// Ingrandire solo il testo lo farebbe uscire da bottoni e righe di altezza
// fissa.
//
// Tetto 1,35 e minimo 0,88 li mette il nativo. Sul sito pubblico e nel browser
// il valore non c'è e non cambia niente.
// ⚠️ Android vuole la `width` esplicita: senza, la WebView impagina a 980 px
// (`setUseWideViewPort`, documentato). Si ricava da `outerWidth`, che la scala
// della pagina non tocca, e si ricalcola quando cambia (rotazione). iOS invece
// ricava la larghezza dalla scala da sé, anche ruotando (provato).
// 🔴 Next, dopo l'avvio, AGGIUNGE un secondo meta viewport col valore suo, e
// vince l'ultimo (visto su Android: scala scritta, pagina rimasta a 1). Per
// questo si scrivono tutti, e si riscrivono quando Next ne aggiunge o ne
// cambia uno.
// Nel <body> e non nel <head>: il meta viewport di Next deve già esistere.
// =============================================================================
export const TEXT_SCALE_SCRIPT = `(function(){
var first=document.querySelector('meta[name=viewport]');if(!first)return;
var base=first.getAttribute('content'),ow=0;
function apply(){
var a=window.BBTextScale,s=window.__bbTextScale||(a&&+a.get());if(!s)return;
s=Math.round(s*100)/100;
var c=base;
if(Math.abs(s-1)>=0.01){ow=outerWidth||screen.width;c=(a?'width='+Math.round(ow/s)+', ':'')+'initial-scale='+s+', minimum-scale='+s+', maximum-scale='+s+', viewport-fit=cover';}
document.querySelectorAll('meta[name=viewport]').forEach(function(m){if(m.getAttribute('content')!==c)m.setAttribute('content',c);});
}
window.__bbApplyTextScale=apply;apply();
new MutationObserver(apply).observe(document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['content']});
if(window.BBTextScale)addEventListener('resize',function(){if((outerWidth||screen.width)!==ow)apply();});
})();`;
