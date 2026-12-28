(() => {
  const Sal = globalThis.Sal;
  if (document.getElementById('sal-auto')) return;
  const app = !!Sal.app;   // דף אפליקציה מלא, לעומת פאנל בתוך אתר הרשת
  const { parse } = Sal.parser, { rank, quantity, step, portions, packPrice, packSize, key } = Sal.matcher;
  const { ask, alias, recall, remember } = Sal.clarify, { compare, uneven, split, common, variants } = Sal.basket;

  const store = globalThis.chrome?.storage?.local
    ? { get: async (k) => (await chrome.storage.local.get(k))[k], set: (k, v) => chrome.storage.local.set({ [k]: v }) }
    : { get: async (k) => { try { return JSON.parse(localStorage.getItem('sal:' + k) ?? 'null') ?? undefined; } catch { return undefined; } }, set: async (k, v) => { try { localStorage.setItem('sal:' + k, JSON.stringify(v)); } catch { /* אין אחסון: ממשיכים בלי לזכור */ } } };

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
    }
    e.append(...kids.flat().filter((x) => x != null && x !== false));
    return e;
  };
  const money = (n) => `${n.toFixed(2)} ₪`;
  const sum = (n) => h('span', { className: 'sum' }, h('b', {}, n.toFixed(2)), h('i', {}, '₪'));
  const draw = (markup, className) => { const e = h('span', { className }); e.innerHTML = markup; return e; };   // רק סימונים קבועים מהקוד, לא טקסט מהרשת
  const icon = (d, w = 3) => draw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`, 'ic');
  const PLUS = 'M12 5v14M5 12h14', TICK = 'M5 13l5 5L19 7', MIC = 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3';
  // תמונת המוצר מהרשת, או ציור עד שיש תמונה
  const picture = (name, src) => {
    const a = Sal.art(name), drawn = () => draw(a.svg, 'pic');
    const img = src && h('img', { className: 'pic', src, alt: '', onerror: () => img.replaceWith(drawn()) });
    return img || drawn();
  };
  const thumb = (name, src) => h('span', { className: 'thumb', style: `background:${Sal.art(name).bg}` }, picture(name, src));

  const host = h('div', { id: 'sal-auto' });
  const root = host.attachShadow({ mode: 'open' });
  // כל גדלי הטקסט נגזרים מ---fs, ולכן כפתור גודל הכתב משנה משתנה אחד בלבד.
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;margin:0;letter-spacing:0} [hidden]{display:none!important}
  .tab,.panel{--fs:1;--hs:1;--sun:#ffe94a;--pale:#fff6b8;--ink:#2b0f3a;--deep:#472358;--pink:#d91c63;--soft:#6a5376;--bad:#b3124d;--mist:#f5f0f7;
    --t1:calc(15px*var(--fs));--t2:calc(17px*var(--fs));--t3:calc(19px*var(--fs));--big:Karantina,Assistant,"Segoe UI",sans-serif;
    direction:rtl;color:var(--ink);font-family:Assistant,"Segoe UI",Arial,sans-serif;font-size:var(--t2);line-height:1.35}
  .panel[data-size="1"]{--fs:1.15;--hs:1.05} .panel[data-size="2"]{--fs:1.35;--hs:1.1}
  .tab{position:fixed;right:0;top:42%;z-index:2147483000;background:var(--pink);color:#fff;border:0;border-radius:16px 0 0 16px;padding:18px 12px;writing-mode:vertical-rl;font-weight:800;cursor:pointer;box-shadow:0 4px 18px #0003}
  .panel{position:fixed;inset:0 0 0 auto;width:min(420px,100vw);z-index:2147483001;background:var(--sun);box-shadow:0 0 40px #0004;overflow:hidden;animation:slide .24s ease-out}
  .panel.app{inset:0;width:min(560px,100vw);margin:0 auto;box-shadow:none;animation:none}
  button,input,textarea,a{font:inherit;color:inherit} button{cursor:pointer;border:0;background:none;padding:0;transition:transform .12s} button:active:not(:disabled){transform:scale(.96)} button:disabled{cursor:default}
  :focus-visible{outline:3px solid var(--pink);outline-offset:2px} .dock :focus-visible,.dark :focus-visible{outline-color:var(--sun)}
  h1,h2{font-family:var(--big);font-weight:700;line-height:.95} h1{font-size:calc(60px*var(--hs))} h2{font-size:calc(48px*var(--hs));overflow-wrap:anywhere} h1:focus,h2:focus{outline:0}
  ul{list-style:none;padding:0} .ic,.pic{display:grid;place-items:center} .ic svg{width:1.4em;height:1.4em} .sum{display:inline-flex;align-items:baseline;gap:4px;font-weight:800;line-height:1.1} .sum i{font-style:normal;font-size:.52em}
  .stage,.screen{height:100%} .screen{display:flex;flex-direction:column;overflow:hidden} .roll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none} .roll::-webkit-scrollbar,.quick::-webkit-scrollbar{display:none}
  .go{display:flex;align-items:center;justify-content:center;width:100%;min-height:58px;padding:8px 14px;border-radius:18px;background:var(--pink);color:#fff;font-weight:800;font-size:var(--t3);line-height:1.2;text-align:center;text-decoration:none} .go.ink{background:var(--ink)}
  .go:disabled{background:#8d789a} .alt{width:100%;min-height:52px;padding:8px 14px;border-radius:18px;background:var(--mist);font-weight:700} .alt:disabled{color:#75607f}
  .small{font-size:var(--t1)} .bad{color:var(--bad);font-weight:600} .link{min-height:44px;padding:6px 4px;font-weight:700;text-decoration:underline;text-underline-offset:4px}
  .thumb{width:56px;height:56px;flex:none;border-radius:18px;display:grid;place-items:center;overflow:hidden} .thumb .pic{width:46px;height:46px} .thumb svg{width:100%;height:100%} img.pic{object-fit:contain;mix-blend-mode:multiply}
  .field{width:100%;min-height:52px;padding:10px 16px;border:2px solid #8d789a;border-radius:16px;background:#fff;direction:rtl} textarea.field{display:block;height:calc(110px*var(--fs));resize:none;line-height:1.4}

  .head{padding:22px 20px 14px;display:flex;flex-direction:column;gap:12px} .bar{display:flex;align-items:center;gap:10px} .bar h1{flex:1}
  .round{width:48px;height:48px;flex:none;border-radius:50%;background:#fff;font-weight:800;font-size:20px;line-height:1} [data-size="1"] .round.a{font-size:25px} [data-size="2"] .round.a{font-size:30px}
  .add{display:flex;align-items:flex-end;gap:6px;padding:6px 18px 6px 6px;border-radius:20px;background:#fff} .add textarea{flex:1;min-width:0;height:48px;max-height:150px;padding:calc((48px - 1.35em)/2) 0;border:0;background:none;outline:0;resize:none;line-height:1.35;overflow-y:auto} .add:focus-within{outline:3px solid var(--pink);outline-offset:2px}
  textarea::placeholder,input::placeholder{color:var(--soft);opacity:1} .add button{width:48px;height:48px;flex:none;border-radius:16px;background:var(--pink);color:#fff;display:grid;place-items:center}
  .quick{display:flex;gap:8px;margin:0 -20px;padding:3px 20px;overflow-x:auto;scrollbar-width:none} .quick button{flex:none;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:22px;background:var(--pale);font-weight:600} .quick .ic{font-size:11px} .quick .ink{background:var(--ink);color:#fff;font-weight:700} .quick [aria-pressed=true]{background:var(--ink);color:var(--sun)} .quick .mic .ic{font-size:14px}
  .list{background:#fff;border-radius:28px 28px 0 0;padding:8px 0 20px}
  .row{padding:10px 16px;display:flex;flex-direction:column;gap:10px} .line{display:flex;align-items:center;gap:12px} .main{flex:1;min-width:0;min-height:56px;display:flex;align-items:center;gap:12px;text-align:start} .main>span:last-child{min-width:0;overflow-wrap:anywhere}
  .name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:700;line-height:1.2} .sub{display:block;font-size:var(--t1);color:var(--soft)} .sub.bad{color:var(--bad)} .off .thumb{opacity:.55}
  .step{flex:none;display:flex;align-items:center;background:var(--mist);border-radius:22px} .step button{width:44px;height:44px;font-size:24px;font-weight:600;line-height:1} .step b{min-width:24px;max-width:3.4em;text-align:center;font-weight:800;line-height:1.1} .step .w{font-size:var(--t1)}
  .more{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-inline-start:68px} [data-size="2"] .more{padding-inline-start:0} .more>p{width:100%;font-size:var(--t1);font-weight:600} .more>p.light{font-weight:400;color:var(--soft)}
  .chip{min-height:44px;padding:6px 14px;border-radius:14px;background:var(--sun);font-weight:700;text-align:start;line-height:1.2} .chip[aria-pressed=true]{background:var(--ink);color:#fff} .chip.quiet{background:var(--mist)} .chip:disabled{opacity:.6}
  .edit{display:flex;gap:8px;width:100%} .edit .field{flex:1;min-width:0;min-height:48px} .edit button{flex:none;min-height:48px;padding:0 16px;border-radius:16px;background:var(--pink);color:#fff;font-weight:800}
  .others{width:100%;max-height:300px;overflow-y:auto;border-radius:16px;background:var(--mist)} .others button{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;padding:8px 10px;text-align:start} .others button[aria-pressed=true]{background:var(--sun)} .others .thumb{width:44px;height:44px;border-radius:14px;background:#fff} .others .thumb .pic{width:38px;height:38px} .others div{flex:1;min-width:0;line-height:1.2} .others b{white-space:nowrap}
  .none{padding:44px 32px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center} .none h2{font-size:calc(38px*var(--hs))} .none p{max-width:270px} .none>.ic svg{width:190px;height:150px} .none button{min-height:48px;padding:8px 22px;border-radius:24px;background:var(--sun);font-weight:700} .tail{text-align:center;padding-top:6px}
  .dock{position:relative} .dock footer{background:var(--ink);color:#fff;padding:14px 16px 18px;display:flex;flex-direction:column;gap:12px} .cards{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px}
  .card{text-align:start;border-radius:14px;padding:8px 14px 9px;background:var(--deep);color:#fff;font-weight:600;font-size:14px;line-height:1.3} .card>*{display:block} .card>b{font-size:16px;font-weight:700} .card .sum{display:flex;font-size:calc(34px*var(--hs))} .card small{font-size:calc(14px*min(var(--fs),1.15));min-height:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .card[aria-pressed=true]{background:var(--sun);color:var(--ink)} .card[aria-pressed=true] .sum{color:#c4124f} .card.new{background:none;border:2px dashed #a893b3;display:grid;place-content:center;text-align:center} .act{display:flex;gap:10px} .act .go{flex:1;min-height:56px} .act .side{flex:none;padding:0 16px;border-radius:18px;background:var(--deep);font-weight:700}
  .toast{position:absolute;inset:auto 16px calc(100% + 14px);z-index:2;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:6px 18px 6px 6px;border:2px solid #fff;border-radius:18px;background:var(--ink);color:#fff;font-weight:600;animation:pop .18s} .toast button{min-height:44px;padding:0 14px;color:var(--sun);font-weight:800}

  .veil{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;justify-content:flex-end;background:rgba(43,15,58,.62)} .veil>button{flex:1;min-height:48px} .veil>button:active{transform:none}
  .sheet{display:flex;flex-direction:column;max-height:92%;background:#fff;border-radius:28px 28px 0 0;animation:up .28s cubic-bezier(.2,.9,.3,1)} .sheet .top{padding:24px 20px 12px;display:flex;flex-direction:column;gap:6px} .sheet .roll{padding:0 12px} .sheet .end{padding:12px 20px 22px;display:flex;flex-direction:column;gap:10px}
  .lock{width:96px;height:96px} .lock svg{width:96px;height:96px} .sheet.talk{overflow-y:auto} .talk .top{padding:28px 24px 8px;gap:14px;font-size:calc(18px*var(--fs))} .talk .end{padding:12px 24px 26px}
  .ing{width:100%;min-height:60px;padding:4px 8px;display:flex;align-items:center;gap:12px;text-align:start} .ing .thumb{width:46px;height:46px;border-radius:15px} .ing .thumb .pic{width:38px;height:38px} .ing>div{flex:1;min-width:0} .ing>b{white-space:nowrap;font-size:16px} .tick{width:28px;height:28px;flex:none;border-radius:9px;border:2.5px solid #8d789a;display:grid;place-items:center;color:transparent;font-size:13px} [aria-checked=true]>.tick,.tick.on{background:var(--pink);border-color:var(--pink);color:#fff}
  .grid{display:grid;gap:6px;align-items:center;padding:4px 8px} .grid>*{min-width:0} .grid.hd{padding:0 20px 6px;font-weight:700;font-size:var(--t1);text-align:center} .grid.r{min-height:58px} .cost{border-radius:12px;padding:9px 0;text-align:center;font-weight:700;font-size:calc(16px*min(var(--fs),1.15));background:var(--mist)} .cost.win{background:var(--sun)}
  .picks{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px} .picks button{min-height:72px;padding:6px;border-radius:18px;background:var(--ink);color:#fff;font-weight:700;line-height:1.2} .picks .sum{display:flex;justify-content:center;font-size:25px;color:var(--sun)} .cut{display:flex;flex-wrap:wrap;justify-content:center;gap:0 16px;font-size:var(--t1)}

  .title{padding:36px 24px 0} .title p{margin-top:8px;font-size:var(--t3);font-weight:600}
  .belt{position:relative;flex:none;height:min(270px,34vh);margin-top:20px;overflow:hidden;direction:ltr} .belt>.pic{position:absolute;left:50%;bottom:62px;width:160px;height:min(160px,20vh);margin-left:-80px;transform-origin:50% 100%;transition:transform .65s cubic-bezier(.5,0,.2,1)} .belt svg{width:100%;height:100%}
  .rail{position:absolute;inset:auto 0 0;height:66px;background:var(--ink) repeating-linear-gradient(90deg,var(--deep) 0 6px,transparent 6px 57px);transition:background-position .65s cubic-bezier(.5,0,.2,1)}
  .steps{background:#fff;padding:12px 24px} .steps li{display:flex;align-items:center;gap:12px;min-height:42px;font-weight:600;color:var(--soft)} .steps li.now,.steps li.in{color:var(--ink)} .steps li.now{font-weight:800} .steps .n{flex:1;min-width:0;line-height:1.2} .steps .q{white-space:nowrap}
  .dot{width:24px;height:24px;flex:none;border-radius:50%;background:#d9cfdf;color:#fff;display:grid;place-items:center;font-size:10px} .in .dot{background:var(--pink)} .now .dot{background:var(--ink)} .fail .dot{background:#fff;color:var(--bad);border:2px solid var(--bad)}
  .low{background:#fff;padding:10px 24px 22px;display:flex;align-items:center;gap:14px} .low span{flex:1} .low .alt{width:auto;padding:8px 20px;min-height:48px;border-radius:16px}
  .show{flex:1;min-height:190px;position:relative;overflow:hidden} .peek{position:absolute;inset:0;direction:ltr} .peek>.pic{position:absolute;width:104px;height:104px} .peek>.pic:has(img){mix-blend-mode:multiply} .peek>.pic>.pic{width:100%;height:100%} .peek svg{width:100%;height:100%}
  .sack{position:absolute;inset:auto 28px 0;height:min(270px,72%);background:var(--pink);clip-path:polygon(0 0,100% 0,94% 100%,6% 100%);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:700} .sack .sum{font-size:min(78px,12vh)} .sack .sum i{font-size:.4em}
  .end.white{background:#fff;padding:18px 20px 22px;display:flex;flex-direction:column;gap:10px} .mid{text-align:center}
  .hello{padding:32px 24px;display:flex;flex-direction:column;gap:14px} .hello .logo svg{width:112px;height:112px;margin:-14px} .logo{align-self:flex-start} .hello label{font-weight:700} .hello .field{border:0}
  .shop{display:flex;align-items:center;gap:12px;min-height:64px;padding:8px 16px;border-radius:18px;background:#fff;font-size:var(--t3);cursor:pointer} .shop input{width:26px;height:26px;flex:none;accent-color:var(--pink);margin:0} .shop small{margin-inline-start:auto;font-size:var(--t1);color:var(--bad)} .shop small.in{color:var(--ink)}
  @media (max-height:600px){.head{padding-top:12px} .head .bar,.dock .cards{display:none} .title{padding-top:16px}}
  @keyframes up{from{transform:translateY(60px)}} @keyframes pop{from{transform:scale(.8)}} @keyframes slide{from{transform:translateX(40px)}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

  const stage = h('div', { className: 'stage' });
  const panel = h('section', { className: app ? 'panel app' : 'panel', hidden: !app, role: app ? 'main' : 'dialog', 'aria-label': 'Saver', 'data-size': '0' }, stage);
  const tab = h('button', { className: 'tab', hidden: app, onclick: () => toggle(true) }, 'Saver');
  root.append(h('style', {}, CSS), tab, panel);
  document.documentElement.append(host);
  // ב-Karantina הספרות 8 ו-0 כמעט זהות, ולכן ספרות תמיד ב-Assistant.
  // בתוסף הגופנים נטענים מקובצי התוסף. באפליקציה הם כבר מוטמעים בדף.
  if (globalThis.chrome?.runtime?.getURL) for (const [family, f, weight] of [['Karantina', 'karantina', '700'], ['Assistant', 'assistant', '400 800']]) for (const [part, unicodeRange] of [['he', 'U+0590-05FF,U+200C-2010,U+20AA'], ['la', f === 'karantina' ? 'U+0000-002D,U+003A-00FF' : 'U+0000-00FF,U+2212']])
    fetch(chrome.runtime.getURL(`brand/fonts/${f}-${part}.woff2`)).then((r) => r.arrayBuffer()).then((b) => new FontFace(family, b, { weight, unicodeRange }).load()).then((face) => document.fonts.add(face)).catch(() => {});

  // קיצורי המקלדת של האתר לא צריכים לתפוס הקלדה בפאנל. Escape סוגר חלון פתוח, ואחריו את הפאנל.
  for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => { if (e.key !== 'Escape') e.stopPropagation(); else if (t === 'keydown' && !panel.hidden && !closeSheet?.()) toggle(false); });
  function toggle(on = panel.hidden) {
    if (app) return;
    panel.hidden = !on; tab.hidden = on;
    if (on) stage.querySelector('h1')?.focus({ preventScroll: true }); else { stopVoice(); tab.focus({ preventScroll: true }); }
  }
  const SIZES = ['רגיל', 'גדול', 'גדול מאוד'], sizeBtn = h('button', { className: 'round a', onclick: () => { const i = (+panel.dataset.size + 1) % 3; resize(i); store.set('size', i); } }, 'א');
  function resize(i) { panel.dataset.size = i; sizeBtn.setAttribute('aria-label', `גודל הכתב: ${SIZES[i]}. לחיצה מחליפה`); }
  resize(0); store.get('size').then((i) => { if (SIZES[i]) resize(i); });

  let screen = '';
  const view = (name, el) => {
    stopVoice(); closeSheet?.(); screen = name; stage.replaceChildren(el);
    if (!panel.hidden && [document.body, null].includes(document.activeElement)) el.querySelector('h1')?.focus({ preventScroll: true });   // הכפתור שנלחץ נעלם עם המסך הקודם
  };
  const heading = (tag, text) => h(tag, { tabIndex: -1 }, text);

  // חלון שעולה מלמטה. build מקבל את close ומחזיר את התוכן.
  let closeSheet = null;
  function sheet(name, className, build, onclose) {
    closeSheet?.();
    const back = Sal.back, from = root.activeElement;
    const close = () => { veil.remove(); stage.inert = false; Sal.back = back; closeSheet = null; if (from?.isConnected) from.focus({ preventScroll: true }); return true; };
    const leave = () => { close(); onclose?.(); return true; };
    const veil = h('div', { className: 'veil' });
    veil.append(h('button', { 'aria-label': 'סגירה', onclick: leave }), h('section', { className: 'sheet ' + className, role: 'dialog', 'aria-modal': 'true', 'aria-label': name }, ...build(close)));
    stage.inert = true; Sal.back = closeSheet = leave; panel.append(veil); veil.querySelector('h2')?.focus();
    return close;
  }

  // ---- קלט קולי (בתוסף; בטלפון יש מיקרופון במקלדת) ----
  let voice = null;
  function stopVoice() { voice?.stop(); }
  const VOICE_ERR = {
    'not-allowed': 'הגישה למיקרופון חסומה. אפשר להתיר אותה בסמל שליד כתובת האתר.',
    'service-not-allowed': 'הדפדפן או האתר חוסמים הקלטה כאן.',
    'audio-capture': 'לא נמצא מיקרופון.',
    'network': 'אין חיבור לשירות זיהוי הדיבור. נסו שוב.',
    'no-speech': 'לא שמעתי כלום. לחצו ונסו שוב.',
    'language-not-supported': 'הדפדפן לא תומך בזיהוי דיבור בעברית.'
  };
  function voiceButton() {
    const Rec = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
    if (Sal.native || !Rec) return null;
    const text = h('span'), btn = h('button', { className: 'mic', title: 'הדיבור מומר לטקסט בשירות של הדפדפן', onclick: () => (voice ? stopVoice() : start()) }, icon(MIC, 2.5), text);
    const paint = (on) => { btn.setAttribute('aria-pressed', String(on)); text.textContent = on ? 'מקשיב, לחצו לסיום' : 'הקראה'; };
    function start() {
      const rec = new Rec();
      Object.assign(rec, { lang: 'he-IL', continuous: true });
      rec.onresult = (e) => {
        // כל משפט עד הפסקה בדיבור הוא מוצר. "פסיק" בקול מפריד מוצרים.
        for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) add(e.results[i][0].transcript.trim().replace(/\s*(?:^|\s)פסיק(?=\s|$)\s*/g, ', ').replace(/^[,\s]+|[,\s]+$/g, ''));
      };
      rec.onerror = (e) => { if (e.error !== 'aborted') say(VOICE_ERR[e.error] ?? 'ההקלטה נכשלה. נסו שוב.'); };
      rec.onend = () => { if (voice === rec) voice = null; paint(false); };
      try { rec.start(); voice = rec; paint(true); } catch { say('ההקלטה נכשלה. נסו שוב.'); }
    }
    paint(false); return btn;
  }

  // ---- הרשימה: פריט אחד, ולכל רשת שורה משלו ----
  // entry: { n, item, rows: { [רשת]: row }, saved, open }.  row: { search, options, pick, sure, qty, method, chosen, learned, ... }
  let items = [], ids = [], cur = null, cheapest = false, often = {}, last = null, seq = 0, name = '';
  const mem = {}, chain = (id) => Sal.chains[id], ready = () => Sal.registry.filter((c) => c.ready).map((c) => c.id);
  const memory = async (id) => (mem[id] ??= (await store.get('picks:' + id)) ?? {});
  const learn = (id, query, r) => { remember(mem[id], query, r.pick.code, r.search); return store.set('picks:' + id, mem[id]); };
  const rowsOf = (id) => items.map((e) => e.rows[id]).filter(Boolean);
  const certain = (r) => !!r.pick && (r.pick.sure || r.learned || r.chosen);

  async function find(id, item, query, code) { return rank({ ...item, query }, await chain(id).search(query), { cheap: cheapest, remembered: code }); }
  async function lookup(id, item) {
    const known = recall(await memory(id), item.query);
    try {
      let search = known?.query ?? alias(item.query) ?? item.query, options = await find(id, item, search, known?.code);
      if (!options.length && search !== item.query) { search = item.query; options = await find(id, item, search); }
      const pick = options[0] ?? null;
      // המוצר הרגיל אזל או נעלם מהתוצאות, ונבחר תחליף במלאי: מסמנים, כדי שלא ייכנס לסל בשקט.
      const usual = known?.code && pick?.inStock && pick.code !== known.code ? options.find((o) => o.code === known.code) : null;
      const substitute = usual === null || usual?.inStock ? null : usual ? `הרגיל אזל: ${usual.name}` : 'הרגיל לא נמצא';
      return { item, search, options, pick, learned: !!pick && pick.code === known?.code, substitute, ...(pick ? quantity(item, pick) : {}) };
    } catch (e) { return { item, search: item.query, options: [], pick: null, error: e.message }; }
  }
  // עד שלושה חיפושים במקביל בכל רשת
  const lanes = {};
  function lane(id, job) {
    const l = (lanes[id] ??= { busy: 0, wait: [] });
    return new Promise((done) => {
      const run = async () => { l.busy++; try { done(await job()); } finally { l.busy--; l.wait.shift()?.(); } };
      if (l.busy < 3) run(); else l.wait.push(run);
    });
  }
  const search = (e, list = ids) => Promise.all(list.map(async (id) => {
    const { item } = e, r = await lane(id, () => lookup(id, item));
    if (e.item !== item || !items.includes(e)) return;   // נערך או נמחק בינתיים
    const s = e.saved?.[id]; if (s && s.code === r.pick?.code) Object.assign(r, { method: s.method, qty: s.qty, touched: true });
    e.rows[id] = r; settle();
  }));

  // קובע מה ייכנס לסל: מוצר ודאי, במלאי, ופעם אחת בלבד, כי האתר דורס כמות קודמת.
  function settle() {
    for (const id of ids) {
      const seen = new Map();
      for (const e of [...items].sort((a, b) => a.n - b.n)) {
        const r = e.rows[id]; if (!r) continue;
        r.on = certain(r) && r.pick.inStock; r.twin = null;
        if (r.on && seen.has(r.pick.code)) { r.on = false; r.twin = seen.get(r.pick.code); } else if (r.on) seen.set(r.pick.code, e);
      }
    }
    // אותו מוצר בכל הרשתות: פשוט מגדילים את הכמות של השורה הראשונה
    for (const e of items) {
      const t = ids.length && e.rows[ids[0]]?.twin;
      if (!t || !ids.every((id) => e.rows[id] && e.rows[id].twin === t && e.rows[id].method === t.rows[id].method)) continue;
      for (const id of ids) grow(t.rows[id], e.rows[id].qty);
      items = items.filter((x) => x !== e); say(`${e.item.query} כבר ברשימה, הכמות גדלה`); return settle();
    }
    paint();
  }
  const grow = (r, by) => { r.qty = +(r.qty + by).toFixed(3); r.touched = true; };

  const asText = ({ count, size, query }) => [count > 1 ? count : null, size && (size.unit === 'g' ? (size.value >= 1000 ? `${size.value / 1000} ק"ג` : `${size.value} גרם`) : size.value >= 1000 ? `${size.value / 1000} ליטר` : `${size.value} מ"ל`), query].filter(Boolean).join(' ');
  // מוסיף לרשימה ומחזיר פעולת ביטול. rows: תוצאות חיפוש שכבר יש (ממתכון).
  function put(list, rows = []) {
    const undo = [], fresh = [];
    list.forEach((item, i) => {
      const same = items.find((e) => key(e.item.query) === key(item.query)) ?? fresh.find((e) => key(e.item.query) === key(item.query));
      if (!same) { fresh.push({ n: ++seq, item, rows: rows[i] ?? {} }); return; }
      const old = same.item; let grew = false;
      for (const id of ids) { const r = same.rows[id]; if (!r?.pick) continue; const q = quantity(item, r.pick); if (q.method === r.method) { grow(r, q.qty); undo.push(() => grow(r, -q.qty)); grew = true; } }
      if (!grew) { same.item = { ...old, count: (old.count ?? 1) + (item.count ?? 1) }; if (items.includes(same)) search(same); undo.push(() => { same.item = old; search(same); }); }
    });
    items = [...fresh, ...items]; settle();
    for (const e of fresh) { const need = ids.filter((id) => !e.rows[id]); if (need.length) search(e, need); }
    return () => { undo.forEach((f) => f()); items = items.filter((e) => !fresh.includes(e)); settle(); };
  }
  const add = (text) => { const list = parse(text); if (list.length) put(list); return list.length; };
  function drop(e) {
    const at = items.indexOf(e), sent = ids.some((id) => sentNow(e.rows[id])), r = e.rows[cur];
    items = items.filter((x) => x !== e); settle();
    say(`${r?.on ? r.pick.name : e.item.query} ירד מהרשימה${sent ? ', אבל עדיין בסל באתר' : ''}`, () => { items.splice(at, 0, e); settle(); });
  }

  // ---- שורה: כמות, מחיר, שאלות ----
  const kg = (r) => r.method === 'BY_WEIGHT', weight = (q) => (q < 1 ? `${Math.round(q * 1000)} גרם` : `${q} ק"ג`), amount = (r) => (kg(r) ? weight(r.qty) : String(r.qty));
  const cost = (r) => { const p = r.pick; return p?.price == null ? null : kg(r) || p.method === 'BY_UNIT' ? p.price * r.qty : packPrice(p) != null && r.method === p.method ? packPrice(p) * r.qty : null; };
  const about = (r) => !kg(r) && r.pick.method !== 'BY_UNIT';   // נשקל בחנות, ולכן המחיר משוער
  const costText = (r) => { const c = cost(r); return c == null ? (r.pick.price == null ? '' : `${money(r.pick.price)} לק"ג`) : (about(r) ? 'כ-' : '') + money(c); };
  const inStore = (id) => `ב${chain(id).name}`;
  function status(r) {
    if (!r) return ['מחפש…'];
    if (r.busy) return ['מחפש…'];
    if (r.error && !r.pick) return ['לא הצלחתי לבדוק. לוחצים לפרטים', 1];
    if (!r.pick) return [`לא נמצא ${inStore(cur)}. לוחצים לתיקון`, 1];
    if (!r.pick.inStock) return [`אזל ${inStore(cur)}`, 1];
    if (r.twin) return ['כבר ברשימה, בשורה אחרת', 1];
    if (!r.on) return [r.substitute ? `${r.substitute}. לא בטוח שזה התחליף` : 'לא בטוח שזה המוצר', 1];
    const p = r.pick; return [[r.substitute && `${r.substitute}, נבחר תחליף`, p.cheaper && `הכי זול ליחידה, ${p.cheaper.pct}% פחות מ${p.cheaper.than}`, kg(r) ? '' : p.unit, kg(r) && r.qty === 1 ? '' : costText(r), kg(r) && p.price != null ? `${money(p.price)} לק"ג` : ''].filter(Boolean).join(', '), r.substitute ? 1 : 0];
  }
  const isLoose = (r) => r.pick && !r.pick.produce && !r.item.size && r.options.some((o) => o.fit && o.inStock && o.method === 'BY_WEIGHT' && !o.produce);
  // השאלה הבאה על הפריט, אם יש: סוג, מוצר לא ודאי, או כמות במעדנייה
  function question(e, r) {
    const rule = ask(e.item.query), kinds = rule && { title: rule.question, chips: rule.options.map((o) => [o.label, r.search === o.query, () => refine(e, o.query)]) };
    if (kinds && !r.answered && !r.learned) return { ...kinds, must: true };
    const top = r.options.filter((o) => o.inStock).slice(0, 3);
    if (r.pick && !certain(r) && top.length) return { title: 'למה התכוונתם?', must: true, chips: top.map((o) => [o.name, false, () => choose(e, r, o)]) };
    if (isLoose(r)) return { title: 'איזו כמות?', must: true, chips: portionsOf(e, r) };
    return kinds;
  }
  function portionsOf(e, r) {
    const seen = new Set(), packs = [], now = kg(r), loose = r.options.find((o) => o.fit && o.inStock && o.method === 'BY_WEIGHT');
    for (const o of r.options) { const s = o.fit && o.inStock && o.method !== 'BY_WEIGHT' ? packSize(o.unit) : null, k = s && s.value + s.unit; if (s && !seen.has(k)) { seen.add(k); packs.push([s.value, o]); } }
    return [...packs.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, o]) => [`אריזה ${o.unit.replace(/^כ-?\s*/, 'כ-')} · ${money(packPrice(o) ?? o.price)}`, o === r.pick, () => choose(e, r, o)]),
      ...(now ? portions(loose) : [Math.max(.2, portions(loose)[0] ?? .2)]).map((q) => [`${now ? '' : 'במשקל '}${weight(q)} · ${money(loose.price * q)}`, now && r.qty === q, () => choose(e, r, now ? r.pick : loose, { method: 'BY_WEIGHT', qty: q, note: null, touched: true })])];
  }
  const isOpen = (e) => { const r = e.rows[cur]; return e.open ?? !!(r && !r.busy && (r.pick ? !r.chosen && !r.learned && question(e, r)?.must : !r.error && ids.every((id) => e.rows[id] && !e.rows[id].pick))); };

  function choose(e, r, p, extra = {}) {
    const old = { qty: r.qty, method: r.method };
    delete p.cheaper;
    Object.assign(r, { note: null, pick: p, learned: false, chosen: true, error: null, substitute: null }, quantity(r.item, p));
    if (r.touched && old.method === r.method && step(p, r.method) === 1) r.qty = Math.ceil(old.qty);
    Object.assign(r, extra); e.open = null; learn(ids.find((id) => e.rows[id] === r), e.item.query, r); settle();
  }
  // תשובה על סוג המוצר חלה על כל הרשתות
  async function refine(e, query) {
    await Promise.all(ids.map(async (id) => {
      const r = e.rows[id]; if (!r) return;
      r.busy = true; paint();
      try {
        const options = await lane(id, () => find(id, e.item, query).catch((x) => x));
        if (options instanceof Error) throw options;
        if (!options.length) throw new Error('לא נמצאו מוצרים כאלה. נסו אפשרות אחרת.');
        const p = options[0], old = r.touched && r.qty;
        Object.assign(r, { search: query, options, pick: p, learned: false, chosen: false, answered: true, error: null, substitute: null }, quantity(e.item, p));
        if (old && !kg(r)) r.qty = Math.ceil(old);
        if (p.sure && !isLoose(r)) { r.chosen = true; learn(id, e.item.query, r); }
      } catch (x) { r.error = x.message; }
      r.busy = false;
    }));
    e.open = null; settle();
  }
  // עריכת הטקסט: מחפשים מחדש בכל הרשתות, וזוכרים את התיקון לפעם הבאה
  async function edit(e, text) {
    const [item, ...more] = parse(text); if (!item) return;
    const was = e.item, lost = ids.filter((id) => e.rows[id] && !e.rows[id].pick);
    item.group ??= was.group; Object.assign(e, { item, rows: {}, saved: null, open: null, draft: null, editing: false, others: false }); settle();
    if (more.length) put(more);
    await search(e);
    for (const id of lost) if (e.item === item && e.rows[id]?.on) learn(id, was.query, e.rows[id]);
  }
  // הכמות משתנה בכל הרשתות: ביחידות צעד אחד בכל רשת, ובמשקל לאותו משקל
  function change(e, dir) {
    const a = e.rows[cur]; if (!a?.pick) return drop(e);
    const next = +(a.qty + dir * step(a.pick, a.method)).toFixed(3); if (next <= 1e-6) return drop(e);
    for (const id of ids) {
      const r = e.rows[id]; if (!r?.pick) continue; const s = step(r.pick, r.method);
      if (r === a) r.qty = next; else if (kg(r) && kg(a)) r.qty = +(Math.max(1, Math.ceil(next / s - 1e-6)) * s).toFixed(3); else r.qty = +Math.max(s, r.qty + dir * s).toFixed(3);
      r.touched = true;
    }
    settle();
  }

  function rowView(e) {
    const r = e.rows[cur], p = r?.pick, shown = p && certain(r) ? p : null, label = shown?.name ?? e.item.query, [sub, bad] = status(r), open = isOpen(e), act = (fn) => () => { fn(); paint(); };
    const q = open && r && !r.busy ? question(e, r) : null, both = p?.produce && p.sellBy?.includes('BY_WEIGHT') && p.sellBy.includes('BY_UNIT');
    const text = open && (e.editing || (r && !p)) && h('input', { className: 'field', type: 'text', 'data-k': 'edit', value: e.draft ?? asText(e.item), 'aria-label': `תיקון: ${e.item.query}`, enterkeyhint: 'search', oninput: () => { e.draft = text.value; }, onkeydown: (x) => { if (x.key === 'Enter') { x.preventDefault(); edit(e, text.value); } } });
    return [h('div', { className: 'line' },
      h('button', { className: 'main', 'data-k': 'row', 'aria-expanded': String(open), onclick: act(() => { e.open = !open; e.editing = e.others = false; }) }, thumb(label, shown?.image),
        h('span', {}, h('span', { className: 'name' }, label), h('span', { className: bad ? 'sub bad' : 'sub' }, sub), p?.inCart != null && !sentNow(r) && h('span', { className: 'sub' }, `כבר בסל באתר (${p.inCart}). הכמות תוחלף`))),
      h('div', { className: 'step' }, p && h('button', { 'data-k': '+', 'aria-label': `עוד ${label}`, onclick: () => change(e, 1) }, '+'), p && h('b', { className: kg(r) ? 'w' : '', 'aria-live': 'polite' }, amount(r)), h('button', { 'data-k': '-', 'aria-label': p ? `פחות ${label}` : `הסרת ${label}`, onclick: () => change(e, -1) }, p ? '−' : '×'))),
    open && r && h('div', { className: 'more' },
      r.error && h('p', { className: 'bad', role: 'alert' }, r.error),
      !p && !r.error && h('p', {}, `לא נמצא ${inStore(cur)}. אפשר לכתוב את זה אחרת:`),
      q && [h('p', {}, q.title), ...q.chips.map(([t, on, go]) => h('button', { className: 'chip', 'data-k': 'c' + t, 'aria-pressed': String(on), onclick: go }, t))],
      text && h('div', { className: 'edit' }, text, h('button', { onclick: () => edit(e, text.value) }, 'חיפוש')),
      r.note && h('p', { className: 'light' }, r.note),
      shown && key(shown.name) !== key(e.item.query) && h('p', { className: 'light' }, `ביקשת: ${asText(e.item)}`),
      r.error && h('button', { className: 'chip', onclick: act(() => { delete e.rows[cur]; e.open = null; search(e, [cur]); }) }, 'לנסות שוב'),
      r.options.length > 1 && h('button', { className: 'chip quiet', 'data-k': 'alt', 'aria-expanded': String(!!e.others), onclick: act(() => { e.others = !e.others; e.open = true; }) }, 'מוצר אחר'),
      p && h('button', { className: 'chip quiet', 'data-k': 'pen', 'aria-expanded': String(!!e.editing), onclick: act(() => { e.editing = !e.editing; e.open = true; e.focus = e.editing && 'edit'; }) }, 'עריכה'),
      both && h('button', { className: 'chip quiet', 'data-k': 'm', onclick: () => { r.method = kg(r) ? 'BY_UNIT' : 'BY_WEIGHT'; r.qty = kg(r) ? Math.max(1, step(p, r.method)) : 3; r.note = null; r.touched = true; e.open = true; settle(); } }, kg(r) ? 'לפי יחידות' : 'לפי משקל'),
      e.others && h('div', { className: 'others' }, r.options.map((o) => h('button', { 'aria-pressed': String(o === p), onclick: () => { e.others = false; choose(e, r, o); } }, thumb(o.name, o.image), h('div', {}, o.name, h('span', { className: 'sub' }, [o.brand, o.unit, !o.inStock && 'אזל'].filter(Boolean).join(', '))), h('b', {}, o.price == null ? '' : money(packPrice(o) ?? o.price)))))
    )];
  }

  // ---- סיכום לכל רשת ----
  const lostIn = (id) => items.filter((e) => { const r = e.rows[id]; return r && (!r.pick || !r.pick.inStock); });
  const openIn = (id) => items.filter((e) => { const r = e.rows[id]; return r?.pick?.inStock && !certain(r); });
  const loading = (id) => items.some((e) => !e.rows[id] || e.rows[id].busy);
  function summary() {
    const list = compare(ids.map((id) => ({ id, name: chain(id).name, rows: rowsOf(id) }))), odd = ids.length > 1 ? uneven(ids.map(rowsOf)) : [];
    const fair = ids.length > 1 && !odd.length && list.every((x) => x.diff != null && !loading(x.id) && !openIn(x.id).length);
    const order = [...list].sort((a, b) => a.sum - b.sum), gap = fair ? +(order[1].sum - order[0].sum).toFixed(2) : 0, win = gap ? order[0] : null;
    const note = (x) => {
      const lost = lostIn(x.id), unsure = openIn(x.id);
      if (loading(x.id)) return 'מחפש…';
      if (lost.length) return lost.length === 1 ? `חסר: ${lost[0].item.query}` : `חסרים ${lost.length} מוצרים`;
      if (unsure.length) return unsure.length === 1 ? `לבחור: ${unsure[0].item.query}` : `לבחור ${unsure.length} מוצרים`;
      if (x.unpriced) return x.unpriced === 1 ? 'בלי מוצר אחד שנשקל' : `בלי ${x.unpriced} שנשקלים`;
      return odd.length ? 'אריזות שונות' : win === x ? `זול ב-${money(gap)}` : fair && !gap ? 'אותו מחיר' : 'הכול נמצא';
    };
    return { list: list.map((x) => ({ ...x, note: note(x) })), odd, fair, gap, win };
  }

  // ---- מסך הבית ----
  const DEFAULTS = ['אבוקדו', 'קפה', 'בננות', 'חמאה', 'לחם', 'ביצים'];
  let ui = null, timer = null, saveTimer = null, compareDraw = null, toast = null, warned = '';
  const snapshot = () => items.map((e) => ({ item: e.item, q: Object.fromEntries(Object.keys(Sal.chains).map((id) => { const r = e.rows[id]; return [id, r?.pick ? { code: r.pick.code, method: r.method, qty: r.qty } : e.saved?.[id]]; }).filter(([, v]) => v)) }));
  function load(list) { toast?.el.remove(); items = list.map((x, i) => ({ n: seq + list.length - i, item: x.item, saved: x.q, rows: {} })); seq += list.length; settle(); items.forEach((e) => search(e)); }
  function paint() { timer ??= setTimeout(() => { timer = null; render(); }, 16); saveTimer ??= setTimeout(() => { saveTimer = null; store.set('items', snapshot()); }, 300); }
  function say(text, undo) {
    clearTimeout(toast?.t); toast?.el.remove();
    const el = h('div', { className: 'toast', role: 'status' }, h('span', {}, text), undo && h('button', { onclick: () => { el.remove(); undo(); } }, 'ביטול'));
    toast = { el, t: setTimeout(() => el.remove(), undo ? 6000 : 4500) }; ui?.dock.append(el);
  }

  function home() {
    Sal.back = null;
    const input = h('textarea', { rows: 1, 'aria-label': 'מוצר, רשימה או קישור למתכון', placeholder: 'מוצר, רשימה או קישור', enterkeyhint: 'done', autocomplete: 'off', oninput: fit, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }, onbeforeinput: (e) => { if (e.inputType === 'insertLineBreak') { e.preventDefault(); submit(); } } });
    function fit() { input.style.height = 'auto'; input.style.height = Math.max(48, input.scrollHeight) + 'px'; }
    function submit() {
      const text = input.value.trim(); if (!text) { input.focus(); return; }
      if (Sal.fetchPage && Sal.recipe.link(text)) { input.value = ''; fit(); recipe(text); return; }
      if (!add(text)) return;
      input.value = ''; fit(); ui.list.scrollTop = 0;
    }
    ui = { rows: new Map(), quick: h('div', { className: 'quick' }), ul: h('ul'), none: h('div', { className: 'none' }), foot: h('footer'), tail: h('div', { className: 'tail' }, h('button', { className: 'link small', onclick: () => { const old = items; items = []; settle(); say('הרשימה נוקתה', () => { items = old; settle(); }); } }, 'ניקוי הרשימה')) };
    ui.dock = h('div', { className: 'dock' }, ui.foot); ui.list = h('main', { className: 'list roll' }, ui.none, ui.ul, ui.tail);
    view('home', h('div', { className: 'screen' },
      h('header', { className: 'head' }, h('div', { className: 'bar' }, heading('h1', 'מה חסר בבית?'), sizeBtn, !app && h('button', { className: 'round', 'aria-label': 'סגירה', onclick: () => toggle(false) }, '×')),
        h('div', { className: 'add' }, input, h('button', { 'aria-label': 'הוספה לרשימה', onclick: submit }, icon(PLUS))), ui.quick), ui.list, ui.dock));
    ui.mic = voiceButton(); render();
  }

  function render() {
    compareDraw?.();
    if (screen !== 'home') return;
    // רק שורה שהשתנתה מצוירת מחדש, כדי לא לקטוע הקלדה או גלילה
    const alive = new Set(items);
    for (const [e, x] of ui.rows) if (!alive.has(e)) { x.li.remove(); ui.rows.delete(e); }
    items.forEach((e, i) => {
      const x = ui.rows.get(e) ?? { li: h('li') }, r = e.rows[cur]; ui.rows.set(e, x);
      const sig = JSON.stringify([cur, e.item, isOpen(e), e.editing, e.others, status(r), r?.pick?.code, r?.qty, r?.method, r?.error, r?.search, r?.options?.length, r && certain(r), r?.note]);
      if (ui.ul.children[i] !== x.li) ui.ul.insertBefore(x.li, ui.ul.children[i] ?? null);
      if (sig === x.sig) return;
      const at = x.li.contains(root.activeElement) ? root.activeElement.dataset.k : null, want = e.focus || at;
      x.sig = sig; e.focus = null; x.li.className = r?.on || !r ? 'row' : 'row off'; x.li.replaceChildren(...rowView(e).filter(Boolean));
      if (want) ([...x.li.querySelectorAll('[data-k]')].find((b) => b.dataset.k === want) ?? x.li.querySelector('.main')).focus({ preventScroll: true });
    });
    const has = !!items.length, listed = new Set(items.map((e) => key(e.item.query)));
    ui.ul.hidden = ui.tail.hidden = ui.foot.hidden = !has; ui.none.hidden = has;
    const mine = Object.entries(often).sort((a, b) => b[1] - a[1]).map(([q]) => q), quick = [...new Set([...mine.slice(0, 12), ...DEFAULTS])].filter((q) => !listed.has(key(q))).slice(0, 6);
    const chips = JSON.stringify([quick, cheapest]);
    if (chips !== ui.chips) {
      ui.chips = chips;
      ui.quick.replaceChildren(...[Sal.fetchPage && h('button', { className: 'ink', onclick: () => recipe() }, 'ממתכון'), ui.mic,
        ...quick.map((q) => h('button', { 'aria-label': `הוספת ${q}`, onclick: () => add(q) }, icon(PLUS, 4), q)),
        h('button', { 'aria-pressed': String(cheapest), title: 'לפי מחיר ליחידת מידה', onclick: () => { cheapest = !cheapest; store.set('cheap', cheapest); say(cheapest ? 'מעכשיו אבחר את הזול ביותר ליחידת מידה' : 'מעכשיו אבחר את המתאים ביותר'); for (const e of items) { if (ids.some((id) => e.rows[id]?.chosen)) continue; e.saved = null; e.rows = {}; search(e); } settle(); } }, 'הכי זול')].filter(Boolean));
    }
    if (!has) {
      ui.none.replaceChildren(...[draw('<svg viewBox="0 0 190 150" aria-hidden="true"><path d="M40 56h110l-12 84H52z" fill="#d91c63"/><path d="M40 56h110l-2 14H42z" fill="#a81049"/><path d="M66 60c0-50 58-50 58 0" fill="none" stroke="#2b0f3a" stroke-width="7" stroke-linecap="round"/><path d="M76 98h38M76 112h24" stroke="#ffe94a" stroke-width="7" stroke-linecap="round"/></svg>', 'ic'),
        h('h2', {}, name ? `${name}, הרשימה ריקה` : 'הרשימה ריקה'), h('p', {}, 'כותבים הכול בשורה אחת, למשל "2 חלב, ביצים, חצי קילו עגבניות".'),
        last?.length && h('button', { onclick: () => load(last) }, 'להתחיל מהקנייה הקודמת')].filter(Boolean));
      return;
    }
    const all = summary(), more = Sal.native && ready().find((id) => !ids.includes(id)), at = ui.foot.contains(root.activeElement) ? root.activeElement.dataset.k : null, on = rowsOf(cur).filter((r) => r.on).length;
    ui.foot.replaceChildren(h('div', { className: 'cards', role: 'group', 'aria-label': 'באיזו רשת קונים' },
      all.list.map((x) => h('button', { className: 'card', 'data-k': x.id, 'aria-pressed': String(x.id === cur), onclick: () => { cur = x.id; store.set('cur', cur); paint(); } }, h('b', {}, x.name), sum(x.sum), h('small', {}, x.note))),
      more && h('button', { className: 'card new', 'data-k': 'new', onclick: () => join(more) }, h('b', {}, `+ ${chain(more).name}`), h('span', {}, 'להשוות גם שם'))),
    h('div', { className: 'act' }, h('button', { className: 'go', 'data-k': 'go', disabled: !on || loading(cur), onclick: start }, loading(cur) ? 'מחפש מוצרים…' : `למלא סל ${inStore(cur)}`), ids.length > 1 && h('button', { className: 'side', 'data-k': 'cmp', onclick: showCompare }, 'השוואה')));
    if (at) [...ui.foot.querySelectorAll('[data-k]')].find((b) => b.dataset.k === at)?.focus({ preventScroll: true });
  }

  function start() {
    const left = openIn(cur), k = cur + left.map((e) => e.n);
    // מוצר לא ודאי לא נכנס לבד. מזכירים פעם אחת ומראים אותו.
    if (left.length && warned !== k) {
      warned = k; left[0].open = true; render(); ui.rows.get(left[0])?.li.scrollIntoView({ block: 'center' });
      say(left.length === 1 ? `נשאר לבחור: ${left[0].item.query}. לחיצה נוספת תמלא בלי זה.` : `נשאר לבחור ${left.length} מוצרים. לחיצה נוספת תמלא בלעדיהם.`); return;
    }
    fill(cur);
  }
  async function join(id) {
    if (!(await ensureInside(id))) return;
    ids = [...ids, id]; await store.set('chains', ids); await memory(id); items.forEach((e) => search(e, [id])); settle();
  }
  async function leave(id) { ids = ids.filter((x) => x !== id); if (cur === id) cur = ids[0]; await store.set('chains', ids); settle(); }

  function showCompare() {
    const top = h('div', { className: 'top' }), grid = h('div', { className: 'roll' }), end = h('div', { className: 'end' }), cols = `grid-template-columns:minmax(0,1fr) repeat(${ids.length},${ids.length > 2 ? 68 : 84}px)`;
    const title = heading('h2', ''), sub = h('p', {}); top.append(title, sub);
    const close = sheet('השוואה בין הרשתות', '', (shut) => {
      compareDraw = () => {
        const { list, odd, fair, gap, win } = summary();
        title.textContent = win ? `${win.name} זול ב-${money(gap)}` : fair ? 'אותו מחיר' : 'אי אפשר להכריע';
        sub.textContent = fair ? 'אותם מוצרים ואותן אריזות. לפני מבצעים ומשלוח.' : ids.some(loading) ? 'עוד מחפש מוצרים…' : ids.some((id) => lostIn(id).length) ? 'יש מוצר שלא נמצא באחת הרשתות.' : ids.some((id) => openIn(id).length) ? 'יש מוצר שעוד לא בחרתם.' : odd.length ? `הכמות שונה בין הרשתות: ${odd.join(', ')}.` : 'יש מוצרים שהמחיר שלהם נקבע רק בשקילה.';
        grid.replaceChildren(...items.map((e) => {
          const rows = ids.map((id) => e.rows[id]), costs = rows.map((r) => (r?.on ? cost(r) : null)), isOdd = odd.includes(e.item.query), r = e.rows[cur], vs = variants(rows);
          // אריזות שונות: הזול נקבע לפי מחיר מנורמל (ל-100 גרם/לליטר), לא לפי מחיר האריזה
          const pers = vs?.map((v) => v?.per), perWin = isOdd && pers?.every((p) => p && p.base === pers[0].base) && new Set(pers.map((p) => p.value)).size > 1 ? Math.min(...pers.map((p) => p.value)) : null;
          const min = !isOdd && costs.every((c) => c != null) && new Set(costs).size > 1 ? Math.min(...costs) : null;
          return h('div', { className: 'grid r', style: cols }, h('span', {}, h('span', { className: 'name' }, vs || !r?.on ? e.item.query : r.pick.name), !vs && r?.on && h('span', { className: 'sub' }, kg(r) ? weight(r.qty) : r.qty > 1 ? `${r.qty} יחידות` : r.pick.unit),
            // נבחר מוצר אחר באחת הרשתות: אומרים מה נבחר בכל אחת, ולא רק ברשת הנוכחית
            vs && vs.map((v, i) => v && h('span', { className: 'sub' }, `${chain(ids[i]).name}: ${v.name}${v.unit ? ` · ${v.unit}` : ''}${isOdd && v.per ? ` · ${money(v.per.value)} ל${v.per.base}` : ''}`))),
            rows.map((x, i) => h('span', { className: (costs[i] != null && costs[i] === min) || (perWin != null && pers[i].value === perWin) ? 'cost win' : 'cost' }, !x ? '…' : !x.pick || !x.pick.inStock ? 'אין' : x.twin ? '–' : !x.on ? '?' : costs[i] == null ? 'בשקילה' : (about(x) ? 'כ-' : '') + costs[i].toFixed(2))));
        }));
        // פיצול שווה רק כשהחיסכון גדול מדמי משלוח נוספים אפשריים
        const sp = fair ? split(ids.map((id) => items.map((e) => e.rows[id]))) : null;
        // אי אפשר להכריע על כל הסל, אבל כן על המוצרים המשותפים לכל הרשתות
        const part = !fair && !ids.some(loading) ? common(ids.map((id) => items.map((e) => e.rows[id])), odd) : null;
        end.replaceChildren(...[part && h('p', { className: 'small', role: 'status' },
          `ב-${part.count} מתוך ${part.total} המוצרים שנמצאו בכל הרשתות: ${list.map((x, i) => `${x.name} ${money(part.sums[i])}`).join(', ')}${part.win >= 0 ? ` — ${list[part.win].name} זול ב-${money(part.gap)} בחלק הזה` : ' — אותו מחיר בחלק הזה'}. השאר לא נכללים בהשוואה הזו.`),
          sp && sp.saving >= 10 && h('p', { className: 'small', role: 'status' },
          `אם מפצלים (${sp.parts.map((p, i) => p.count ? `${p.count} ב${list[i].name}` : null).filter(Boolean).join(', ')}): ${money(sp.sum)}, חיסכון של ${money(sp.saving)} מול הסל הזול. לפני דמי משלוח נוספים, שיכולים למחוק את החיסכון.`),
          h('div', { className: 'picks' }, list.map((x) => h('button', { disabled: !x.count || loading(x.id), onclick: () => { shut(); cur = x.id; store.set('cur', cur); render(); start(); } }, `לסל ב${x.name}`, sum(x.sum)))),
          Sal.native && h('div', { className: 'cut' }, list.map((x) => h('button', { className: 'link', onclick: () => { shut(); leave(x.id); } }, `בלי ${x.name}`)))].filter(Boolean));
      };
      compareDraw(); return [top, h('div', { className: 'grid hd', style: cols }, h('span'), ids.map((id) => h('span', {}, chain(id).name))), grid, end];
    });
    const old = compareDraw; compareDraw = () => (title.isConnected ? old() : (compareDraw = null)); return close;
  }

  // ---- כניסה לרשתות ----
  const LOCK = '<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="48" fill="#ffe94a"/><path d="M34 44V34c0-19 28-19 28 0v10" fill="none" stroke="#2b0f3a" stroke-width="7"/><rect x="25" y="42" width="46" height="34" rx="9" fill="#d91c63"/><path d="M48 54v10" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>';
  const inside = {};   // id -> Promise של true / false, או null כשלא הצלחנו לבדוק
  const checkInside = (id) => (inside[id] = chain(id).loggedIn().catch(() => null));
  function loginSheet(id, { title, text, strong, yes, no, done }) {
    let close; const status = h('p', { role: 'status' }, text), go = h('button', { className: 'go', onclick: () => {
      go.disabled = true; status.textContent = `פותח את הכניסה של ${chain(id).name}…`;
      chain(id).login(async () => {
        status.textContent = 'בודק שהכניסה הצליחה…';
        if (await checkInside(id)) { close(); done(true); return; }
        status.textContent = 'הכניסה לא הושלמה. אפשר לנסות שוב.'; go.disabled = false;
      });
    } }, yes);
    close = sheet(title, 'talk', (shut) => [h('div', { className: 'top' }, draw(LOCK, 'lock'), heading('h2', title), status, h('p', { className: 'small' }, `הסיסמה מוקלדת בדף של ${chain(id).name}, ולא עוברת דרכנו.`), strong && h('p', {}, h('b', {}, strong))),
      h('div', { className: 'end' }, go, h('button', { className: 'alt', onclick: () => { shut(); done(false, true); } }, no))], () => done(false));
  }
  // מחזיר true אם המשתמש מחובר לרשת בסוף התהליך
  async function ensureInside(id) {
    // לא מחכים לאתר איטי: אם לא אושר חיבור תוך 8 שניות, שואלים מיד (הבדיקה ממשיכה ברקע)
    const known = await Promise.race([inside[id] ?? checkInside(id), new Promise((r) => setTimeout(() => r(null), 8000))]);
    if (known) return true;
    return new Promise((done) => loginSheet(id, { title: `כניסה ל${chain(id).name}`, text: 'בחירה ברשת זו דורשת התחברות למשתמש האישי. תרצו להמשיך?', strong: 'מיד אחרי הכניסה חוזרים לכאן.', yes: 'כן, להתחברות', no: 'לא עכשיו', done }));
  }

  // ---- מסך פתיחה: פעם אחת בלבד ----
  let pendingLink = null;
  function welcome() {
    Sal.back = null; ui = null;
    const input = h('input', { id: 'n', className: 'field', type: 'text', autocomplete: 'given-name' }), msg = h('p', { className: 'bad', role: 'alert' }, pendingLink && 'בחרו לפחות רשת אחת, ומיד נפתח את המתכון.');
    const shops = Sal.registry.filter((c) => c.ready).map((c) => {
      const note = h('small'), box = h('input', { type: 'checkbox', onchange: async () => {
        note.textContent = ''; if (!box.checked) return;
        box.disabled = true; note.className = ''; note.textContent = 'בודק…'; const ok = await ensureInside(c.id);
        box.disabled = false; box.checked = ok; note.className = 'in'; note.textContent = ok ? '✓ מחוברים' : '';
      } });
      return { c, box, el: h('label', { className: 'shop' }, box, c.name, note) };
    });
    const go = async () => {
      ids = shops.filter((x) => x.box.checked && !x.box.disabled).map((x) => x.c.id);
      if (!ids.length) { msg.textContent = 'בחרו לפחות רשת אחת.'; return; }
      name = input.value.trim(); cur = ids[0];
      await store.set('name', name); await store.set('chains', ids); await store.set('welcomed', true); open();
    };
    view('welcome', h('div', { className: 'screen' }, h('div', { className: 'roll hello' }, draw(Sal.logo ?? '', 'logo'), heading('h1', 'ברוכים הבאים'), h('p', {}, 'כותבים רשימת קניות, והסל מתמלא לבד. נכנסים פעם אחת לחשבון של כל רשת שבוחרים.'),
      h('label', { htmlFor: 'n' }, 'איך קוראים לך? (לא חובה)'), input, h('b', {}, 'איפה קונים?'), shops.map((x) => x.el), h('p', { className: 'small' }, `בקרוב: ${Sal.registry.filter((c) => !c.ready).map((c) => c.name).join(', ')}`)),
    h('div', { className: 'end white' }, msg, h('button', { className: 'go', onclick: go }, 'בואו נתחיל'))));
  }

  // ---- מתכון: קישור או טקסט -> מרכיבים -> רשימה ----
  function recipe(text = '') {
    sheet('מוצרים ממתכון', '', (close) => {
      const src = h('textarea', { id: 'r', className: 'field', value: text, placeholder: 'https://…' }), msg = h('p', { className: 'bad', role: 'alert' }), go = h('button', { className: 'go', onclick: run }, 'למצוא את המרכיבים');
      async function run() {
        const value = src.value.trim(), url = Sal.recipe.link(value); msg.textContent = '';
        if (!value) { msg.textContent = 'הדביקו קישור למתכון, או את רשימת המרכיבים.'; src.focus(); return; }
        go.disabled = true; go.textContent = 'קורא את המתכון…';
        try {
          const found = url ? Sal.recipe.fromHtml(await Sal.fetchPage(url)) : { name: 'המרכיבים שלך', lines: value.split(/\n+/) }, list = found ? Sal.recipe.ingredients(found.lines) : [];
          if (!list.length) throw new Error('לא מצאתי כאן רשימת מרכיבים. אפשר להעתיק אותה מהאתר ולהדביק כאן.');
          if (src.isConnected) { close(); ingredients(found.name, list); } return;
        } catch (e) { msg.textContent = e.message; }
        go.disabled = false; go.textContent = 'למצוא את המרכיבים';
      }
      if (text) setTimeout(run);
      return [h('div', { className: 'top' }, heading('h2', 'יש מתכון?'), h('label', { htmlFor: 'r' }, 'מדביקים קישור למתכון, או את המרכיבים עצמם. אפשר גם לשתף לכאן מהדפדפן.')), h('div', { className: 'end' }, src, msg, go)];
    });
  }
  function ingredients(title, list) {
    const parsed = list.map((g) => ({ ...(parse(g.line)[0] ?? { query: g.query, count: null, size: null, group: null }), units: true })), rows = list.map((g, i) => ({ g, item: parsed[i], on: false, res: null, el: h('button', { className: 'ing', role: 'checkbox' }) }));
    const info = h('p', { role: 'status' }, 'בודק מה יש בסופר…'), go = h('button', { className: 'go', disabled: true }, 'בודק…'); let left = rows.length;
    const found = (x) => x.res && ids.some((id) => certain(x.res[id]) && x.res[id].pick.inStock);
    const show = (x) => {
      const r = x.res?.[cur], hit = found(x), ok = r && certain(r) && r.pick.inStock, listed = items.some((e) => key(e.item.query) === key(x.item.query)), away = hit ? ids.filter((id) => !certain(x.res[id]) || !x.res[id].pick.inStock).map((id) => chain(id).name) : [];
      const need = x.g.raw && x.g.raw !== x.g.query ? `במתכון: ${x.g.raw}` : '';
      x.el.disabled = !hit; x.el.setAttribute('aria-checked', String(x.on)); x.el.onclick = () => { x.on = !x.on; show(x); count(); };
      x.el.replaceChildren(h('span', { className: 'tick' }, icon(TICK, 4)), thumb(ok ? r.pick.name : x.g.query, ok ? r.pick.image : null),
        h('div', {}, h('span', { className: 'name' }, ok ? r.pick.name : x.g.query), h('span', { className: x.res && !hit ? 'sub bad' : 'sub' }, !x.res ? 'בודק…' : !hit ? 'לא נמצא בסופר' : !x.on ? (x.g.home ? 'בדרך כלל יש בבית' : 'יש בבית') : [need, listed && 'כבר ברשימה', away.length && `אין ב${away.join(', ')}`].filter(Boolean).join(', '))), h('b', {}, x.on && ok ? costText(r) : ''));
    };
    const count = () => { const n = rows.filter((x) => x.on).length; go.disabled = !n || left > 0; go.textContent = left ? 'בודק…' : !n ? 'הכול כבר בבית' : n === 1 ? 'הוספת מוצר אחד לרשימה' : `הוספת ${n} מוצרים לרשימה`; };
    const close = sheet(title, '', () => [h('div', { className: 'top' }, heading('h2', title), info), h('div', { className: 'roll' }, rows.map((x) => x.el)), h('div', { className: 'end' }, go)]);
    go.onclick = () => { const pick = rows.filter((x) => x.on); close(); const undo = put(pick.map((x) => x.item), pick.map((x) => x.res)); ui.list.scrollTop = 0; say(pick.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${pick.length} מוצרים נוספו לרשימה`, undo); };
    rows.forEach(async (x) => {
      show(x); const res = await Promise.all(ids.map((id) => lane(id, () => lookup(id, x.item))));
      x.res = Object.fromEntries(ids.map((id, i) => [id, res[i]])); x.on = !x.g.home && found(x); left--; info.textContent = left ? `בודק מה יש בסופר… נשארו ${left}` : 'מורידים את הסימון ממה שכבר יש בבית.'; show(x); count();
    });
  }

  // ---- הסל מתמלא ----
  const HOURS = 36e5, stamp = (r) => `${r.pick.code}|${r.method}|${r.qty}`, sentNow = (r) => !!r?.sent && Date.now() - r.sentAt < 3 * HOURS;
  async function fill(id) {
    Sal.back = () => true;
    const shop = chain(id), todo = items.filter((e) => e.rows[id]?.on).reverse().map((e) => ({ e, r: e.rows[id] })), now = h('p', { role: 'status' }, 'בודק חיבור לחשבון…');
    let stopped = false; const stop = h('button', { className: 'alt', onclick: () => { stopped = true; stop.disabled = true; stop.textContent = 'עוצר…'; } }, 'עצירה');
    const belt = todo.map(({ r }) => picture(r.pick.name, r.pick.image)), rail = h('div', { className: 'rail' }), box = h('div', { className: 'belt', 'aria-hidden': 'true' }, belt, rail);
    const lines = todo.map(({ r }) => h('li', {}, h('span', { className: 'dot' }, icon(TICK, 4)), h('span', { className: 'n' }, r.pick.name), h('span', { className: 'q' }, kg(r) ? weight(r.qty) : `x${r.qty}`)));
    const move = (i) => { [...box.children].slice(0, -1).forEach((el, j) => { el.style.transform = `translateX(${(j - i) * 190}px) scale(${j === i ? 1 : .72})`; el.style.visibility = Math.abs(j - i) > 3 ? 'hidden' : ''; }); rail.style.backgroundPosition = `${i * -190}px 0`; };
    view('fill', h('div', { className: 'screen' }, h('div', { className: 'title' }, heading('h1', 'הסל מתמלא'), now), box, h('ul', { className: 'steps roll' }, lines), h('div', { className: 'low' }, h('span', { className: 'small' }, app && !Sal.native ? 'אפשר לעבור ללשונית אחרת, אבל לא לסגור את זו.' : 'משאירים את האפליקציה פתוחה עד הסוף.'), stop))); move(0);
    if (app && shop.needsLogin) {   // גם מרענן את האסימון של האתר לפני ההוספה
      let ok; try { ok = await shop.loggedIn(); } catch (e) { home(); say(e.message); return; }
      if (stopped) { home(); return; }
      if (!ok) {
        const other = ids.find((x) => x !== id && !chain(x).needsLogin && rowsOf(x).some((r) => r.on)); home();
        loginSheet(id, { title: `נכנסים פעם אחת ל${shop.name}`, text: `${shop.name} ממלאת סל רק למי שמחובר.`, strong: 'מיד אחרי הכניסה הסל יתמלא לבד.', yes: `כניסה באתר ${shop.name}`, no: other ? `להמשיך ב${chain(other).name}, בלי כניסה עכשיו` : 'לא עכשיו',
          done: (inNow, pressed) => { if (inNow) fill(id); else if (pressed && other) { cur = other; fill(other); } } }); return;
      }
    }
    const failed = [];
    for (const [i, { e, r }] of todo.entries()) {
      if (stopped) { home(); say('המילוי נעצר. מה שכבר נכנס נשאר בסל.'); return; }
      move(i); now.textContent = `${i + 1} מתוך ${todo.length}: ${r.pick.name}`; lines[i].className = 'now'; lines[i].scrollIntoView({ block: 'nearest' });
      if (sentNow(r) && r.sent === stamp(r)) { lines[i].className = 'in'; continue; }   // כבר נכנס, וכך לא דורסים שינוי שנעשה באתר
      try { await shop.add(r.pick.code, r.method, r.qty); Object.assign(r, { sent: stamp(r), sentAt: Date.now() }); lines[i].className = 'in'; await learn(id, e.item.query, r); }
      catch (x) { failed.push({ e, r, why: x.message }); lines[i].className = 'fail'; }
    }
    if (stopped && failed.length === todo.length) { home(); return; }
    const good = todo.filter((x) => !failed.some((f) => f.r === x.r));
    if (good.length) { for (const { e } of good) often[e.item.query] = (often[e.item.query] ?? 0) + 1; last = snapshot(); store.set('often', often); store.set('last', last); }
    finish(id, good, failed);
  }

  function finish(id, good, failed) {
    const shop = chain(id), n = good.length, { sum: total, unpriced } = Sal.basket.total(good.map((x) => x.r));
    const out = [...failed.map((f) => f.r.pick.name), ...items.filter((e) => !e.rows[id]?.on && !e.rows[id]?.twin).map((e) => e.item.query)];
    const AT = [[2, -12, 14], [25, -4, 44], [49, 6, 24], [72, 14, 4]];
    const pay = 'לתשלום באתר ' + shop.name, back = () => { home(); return true; }; Sal.back = back;
    // הכפתור רק מוביל לדף התשלום. האפליקציה לא לוחצת שם על כלום: הזמנה ותשלום הם של המשתמש בלבד.
    view('done', h('div', { className: 'screen' }, h('div', { className: 'title' }, heading('h1', n ? 'הסל מוכן' : 'הסל לא התמלא'), h('p', { role: 'status' }, !n ? failed[0]?.why ?? '' : (n === 1 ? 'מוצר אחד מחכה' : `${n} מוצרים מחכים`) + ` ב${shop.name}`)),
      h('div', { className: 'show' }, h('div', { className: 'peek', 'aria-hidden': 'true' }, good.slice(0, 4).map(({ r }, i) => { const p = h('span', { className: 'pic', style: `left:${AT[i][0]}%;bottom:calc(min(270px,72%) - 34px + ${AT[i][2]}px);transform:rotate(${AT[i][1]}deg)` }, picture(r.pick.name, r.pick.image)); return p; })),
        h('div', { className: 'sack' }, h('span', {}, 'סכום משוער'), sum(total), h('span', { className: 'small' }, unpriced === 1 ? 'בלי מוצר אחד שנשקל בחנות' : unpriced ? `בלי ${unpriced} מוצרים שנשקלים בחנות` : 'הסכום הסופי באתר'))),
      h('div', { className: 'end white' }, out.length > 0 && h('p', { className: 'bad' }, `לא נכנסו לסל: ${out.join(', ')}${n && failed[0] ? ` (${failed[0].why})` : ''}`),
        !n ? h('button', { className: 'go ink', onclick: () => fill(id) }, 'לנסות שוב') : shop.openCheckout ? h('button', { className: 'go ink', onclick: shop.openCheckout }, pay) : app ? h('a', { className: 'go ink', href: shop.checkoutUrl, target: '_blank' }, pay) : [h('a', { className: 'go ink', href: shop.checkoutUrl }, pay), h('button', { className: 'alt', onclick: () => location.reload() }, 'הצגת הסל')],
        h('button', { className: 'alt', onclick: back }, 'שכחתי משהו, חזרה לרשימה'), h('p', { className: 'small mid' }, 'ההזמנה והתשלום רק בידיים שלכם.'))));
  }

  // ---- התחלה ----
  async function open() {
    await Promise.all(ids.map(memory)); if (!ids.includes(cur)) cur = ids[0];
    home(); if (pendingLink) { const link = pendingLink; pendingLink = null; recipe(link); }
  }
  const takeLink = () => Sal.recipe?.link(Sal.shared?.()) ?? null;
  globalThis.__saverShared = () => { pendingLink = takeLink(); if (!pendingLink || screen === 'fill') return; if (ids.length) open(); else welcome(); };   // שיתוף קישור מהדפדפן כשהאפליקציה כבר פתוחה
  (async () => {
    [cheapest, often, last, name, cur] = [!!(await store.get('cheap')), (await store.get('often')) ?? {}, await store.get('last'), (await store.get('name')) ?? '', await store.get('cur')];
    ids = ((await store.get('chains')) ?? (Sal.native ? [] : ready())).filter((id) => ready().includes(id)); if (!ids.length && !Sal.native) ids = ready().slice(0, 1);
    pendingLink = takeLink();
    if (!ids.length || (Sal.native && !(await store.get('welcomed')))) { ids = []; welcome(); }
    else {
      const saved = (await store.get('items')) ?? parse((await store.get('list')) ?? '').map((item) => ({ item }));   // גרסאות קודמות שמרו טקסט
      await open(); if (saved.length) load(saved);
    }
    document.dispatchEvent(new Event('saver:ready'));
  })();
  if (location.hash === '#sal') toggle(true);
})();
