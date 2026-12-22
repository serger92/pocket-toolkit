/*
 * Content-Security-Policy for the local copy: only this app's own files may run or be contacted, so a flaw
 * in a tool could not load foreign code or send data away. claude.ai adds its own policy (and its own
 * scripts) to artifacts, so nothing is added there.
 */
/*
 * Starter for the HTML/CSS/JS playground. Its frame (sandbox="allow-scripts", so no access to the app) inherits this
 * policy, which refuses inline code; this fixed script is allowed by its hash and runs the user's code from blob: URLs.
 * After any change to the text, PLAY_HASH must be recomputed (SHA-256, Base64).
 */
const PLAY_BOOT = String.raw`(()=>{const d=JSON.parse(document.getElementById('pk').textContent),say=(level,a)=>parent.postMessage({pk:1,level,msg:a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ')},'*');for(const l of ['log','warn','error','info']){const o=console[l];console[l]=(...a)=>{say(l,a);o.apply(console,a)}}window.onerror=(m,s,l)=>say('error',[m+' (line '+l+')']);const st=document.createElement('style');st.textContent=d.css;document.head.append(st);document.body.innerHTML=d.html;const code=[];document.querySelectorAll('script').forEach(s=>{if(!s.src&&(!s.type||/javascript/.test(s.type)))code.push(s.textContent)});let n=0;const on=[];document.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes])if(/^on[a-z]+$/.test(a.name)){if(!e.dataset.pkOn)e.dataset.pkOn=++n;on.push('document.querySelector(\'[data-pk-on="'+e.dataset.pkOn+'"]\').'+a.name+'=function(event){'+a.value+'\n}');e.removeAttribute(a.name)}});code.push(...on,d.js);for(const c of code){const s=document.createElement('script');s.async=false;s.src=URL.createObjectURL(new Blob([c],{type:'text/javascript'}));document.body.append(s)}})()`;
const PLAY_HASH = 'sha256-nIMjJTVNwatX15xQzz1yvXNfnyyOfqjglVGmuLq9Ufc=';
if (window.top === window && !window.claude) {
  const self_ = location.protocol === 'file:' ? "'self' file:" : "'self'", m = document.createElement('meta');
  m.httpEquiv = 'Content-Security-Policy';
  m.content = [`default-src 'none'`, `script-src ${self_} blob: 'wasm-unsafe-eval' '${PLAY_HASH}'`, `worker-src ${self_} blob:`, `style-src ${self_} 'unsafe-inline'`, `img-src ${self_} data: blob:`, `media-src blob: data:`, `font-src ${self_} data:`, `connect-src ${self_} blob: data:`, `manifest-src ${self_}`, `frame-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`].join('; ');
  document.head.append(m); window.STRICT_CSP = true;
}
