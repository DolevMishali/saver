// העיצוב של כל המסכים (Shadow DOM של panel.js)
(() => {
  // כל גדלי הטקסט נגזרים מ---fs, ולכן כפתור גודל הכתב משנה משתנה אחד בלבד.
  globalThis.Sal.css = `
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
  textarea::placeholder,input::placeholder{color:var(--soft);opacity:1} .add button{width:56px;height:56px;margin:-4px 0;flex:none;border-radius:18px;background:var(--pink);color:#fff;display:grid;place-items:center} .add .mic{background:var(--ink);color:var(--sun);font-size:19px}
  .quick{display:flex;gap:8px;margin:0 -20px;padding:3px 20px;overflow-x:auto;scrollbar-width:none} .quick button{flex:none;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:22px;background:var(--pale);font-weight:600} .quick .ic{font-size:11px} .quick .ink{background:var(--ink);color:#fff;font-weight:700} .quick [aria-pressed=true]{background:var(--ink);color:var(--sun)}
  .list{background:#fff;border-radius:28px 28px 0 0;padding:8px 0 20px}
  .row{padding:10px 16px;display:flex;flex-direction:column;gap:10px} .line{display:flex;align-items:center;gap:12px} .main{flex:1;min-width:0;min-height:56px;display:flex;align-items:center;gap:12px;text-align:start} .main>span:last-child{min-width:0;overflow-wrap:anywhere}
  .name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:700;line-height:1.2} .sub{display:block;font-size:var(--t1);color:var(--soft)} .sub.bad{color:var(--bad)} .sub.same{color:var(--ink);font-weight:700} .sub.same .ic{display:inline-grid;margin-inline-end:4px;font-size:.62em} .off .thumb{opacity:.55}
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
  .voice h2{font-size:calc(40px*var(--hs))} .voice .top.hear{flex-direction:row;align-items:center;gap:16px;padding-bottom:10px} .hear>div{flex:1;min-width:0} .hear .link{min-height:44px} .voice .roll{padding:0 20px;min-height:96px} .voice .roll>p{padding:6px 0} .hint{font-size:var(--t3);line-height:1.4}
  .orb{position:relative;width:72px;height:72px;flex:none;border-radius:50%;background:var(--mist);color:var(--ink);display:grid;place-items:center;font-size:20px} .orb .ic{position:relative} .orb[data-on=true]{background:var(--ink);color:var(--sun)} .orb[data-on=true]::before{content:"";position:absolute;inset:0;border-radius:50%;background:var(--sun);z-index:-1;transform:scale(calc(1 + var(--level,0)*.4));transition:transform .12s} .orb{z-index:0}
  .heard li{padding:4px 0;border-bottom:2px solid var(--mist);display:flex;flex-direction:column;gap:8px} .heard .main{min-height:48px} .heard .qty{flex:none;padding:4px 10px;border-radius:12px;background:var(--pale);font-size:var(--t1);white-space:nowrap} .heard .gone{width:44px;height:44px;flex:none;font-size:24px;font-weight:600} .heard .edit,.heard .more{padding:0 0 8px} .heard .faint{color:var(--soft)} .heard .faint .name{font-weight:600} .heard .line{gap:8px} .side{padding:12px 0 4px} .side h3{margin:0;font-size:var(--t2)} .side .more{padding:8px 0} .side summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}
  .add .cam{background:var(--sun);color:var(--ink);font-size:20px} .photos .roll{display:flex;flex-direction:column;gap:8px} .photos .hints{display:flex;flex-direction:column;gap:10px;padding:4px 0 8px} .taken{align-self:center;max-width:100%;max-height:min(300px,38vh);border-radius:20px;object-fit:contain} .thumb.shot{width:60px;height:60px;border-radius:16px;background:var(--mist);color:var(--soft)} .thumb.shot canvas{width:100%;height:100%}
  .photos .main{gap:10px} .photos .main:disabled{color:inherit} .photos .more{padding-inline-start:38px} .photos .out .name{font-weight:600} .photos .step b{min-width:20px} .photos .step button{width:40px} .photos .step button:disabled{opacity:.35} .photos .gone{margin-inline-start:-4px}
  .live{color:var(--soft);overflow-wrap:anywhere} .pairs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .grid{display:grid;gap:6px;align-items:center;padding:4px 8px} .grid>*{min-width:0} .grid.hd{padding:0 20px 6px;font-weight:700;font-size:var(--t1);text-align:center} .grid.r{min-height:58px} .cost{border-radius:12px;padding:9px 0;text-align:center;font-weight:700;font-size:calc(16px*min(var(--fs),1.15));background:var(--mist)} .cost.win{background:var(--sun)}
  .picks{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px} .picks button{min-height:72px;padding:6px;border-radius:18px;background:var(--ink);color:#fff;font-weight:700;line-height:1.2} .picks .sum{display:flex;justify-content:center;font-size:25px;color:var(--sun)} .cut{display:flex;flex-wrap:wrap;justify-content:center;gap:0 16px;font-size:var(--t1)}

  .title{padding:36px 24px 0} .title p{margin-top:8px;font-size:var(--t3);font-weight:600}
  .belt{position:relative;flex:none;height:min(270px,34vh);margin-top:20px;overflow:hidden;direction:ltr} .belt>.pic{position:absolute;left:50%;bottom:62px;width:160px;height:min(160px,20vh);margin-left:-80px;transform-origin:50% 100%;transition:transform .65s cubic-bezier(.5,0,.2,1)} .belt svg{width:100%;height:100%}
  .rail{position:absolute;inset:auto 0 0;height:66px;background:var(--ink) repeating-linear-gradient(90deg,var(--deep) 0 6px,transparent 6px 57px);transition:background-position .65s cubic-bezier(.5,0,.2,1)}
  .steps{background:#fff;padding:12px 24px} .steps li{display:flex;align-items:center;gap:12px;min-height:42px;font-weight:600;color:var(--soft)} .steps li.now,.steps li.in{color:var(--ink)} .steps li.now{font-weight:800} .steps .n{flex:1;min-width:0;line-height:1.2} .steps .q{white-space:nowrap}
  .dot{width:24px;height:24px;flex:none;border-radius:50%;background:#d9cfdf;color:#fff;display:grid;place-items:center;font-size:10px} .in .dot{background:var(--pink)} .now .dot{background:var(--ink)} .fail .dot{background:#fff;color:var(--bad);border:2px solid var(--bad)}
  .low{background:#fff;padding:10px 24px 22px;display:flex;align-items:center;gap:14px} .low span{flex:1} .low .alt{width:auto;padding:8px 20px;min-height:48px;border-radius:16px}
  .show{flex:1 0 230px;position:relative;overflow:hidden} .peek{position:absolute;inset:0;direction:ltr} .peek>.pic{position:absolute;width:104px;height:104px} .peek>.pic:has(img){mix-blend-mode:multiply} .peek>.pic>.pic{width:100%;height:100%} .peek svg{width:100%;height:100%}
  .sack{position:absolute;inset:auto 28px 0;min-height:min(270px,72%);padding:14px 30px;text-align:center;background:var(--pink);clip-path:polygon(0 0,100% 0,94% 100%,6% 100%);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:700} .sack .sum{font-size:min(72px,11vh)} .screen:has(.sack){overflow-y:auto} .told-site p+p{margin-top:6px} .parts{font-weight:700} .sack .sum i{font-size:.4em} .bill{display:flex;flex-wrap:wrap;justify-content:center;gap:0 22px;margin:2px 0 4px;font-size:var(--t2)} .bill div{display:flex;gap:6px} .bill dt{font-weight:600} .bill dd{margin:0;font-weight:800;white-space:nowrap} .sack .small,.total .small{text-align:center;max-width:26ch}
  .end.white{background:#fff;padding:18px 20px 22px;display:flex;flex-direction:column;gap:10px} .mid{text-align:center}
  .gear .ic svg{width:26px;height:26px} .go small{display:block;font-size:var(--t1);font-weight:600} .side.wide{flex:1;min-height:52px;padding:6px 10px}
  .head>.small{font-weight:600} .meter{height:8px;border-radius:4px;background:var(--pale);overflow:hidden} .meter i{display:block;height:100%;border-radius:4px;background:var(--pink);transition:width .25s} .bar h1.long{font-size:calc(46px*var(--hs))}
  .check{padding:16px 20px 24px;display:flex;flex-direction:column;gap:12px} .check>*{flex:none} .check h2{text-align:center;font-size:calc(36px*var(--hs));line-height:1} .check .more{padding:0} .check .facts{color:var(--soft)} .soft{color:var(--soft)}
  .why{display:flex;flex-direction:column;gap:4px;padding:12px 16px;border-radius:16px;background:var(--pale);font-weight:700;line-height:1.25} .why p+p{font-weight:400;font-size:var(--t1)} .fine{display:flex;align-items:center;gap:8px} .fine .ic{font-size:14px}
  .photo{align-self:center;width:min(150px,36vw,18vh);height:min(150px,36vw,18vh);border-radius:32px;display:grid;place-items:center;overflow:hidden} .photo .pic{width:84%;height:84%} .photo svg{width:100%;height:100%} .photo.off{opacity:.5}
  .deal{justify-content:center;gap:20px} .price{font-size:calc(24px*var(--fs));font-weight:800} .tools{justify-content:center} .rule{padding:12px 16px!important;border-radius:16px;background:var(--mist)} .rule .chip{background:#fff} .rule .chip[aria-pressed=true]{background:var(--ink)}
  .total{display:flex;flex-direction:column;align-items:center;gap:2px;padding:26px 16px;border-radius:24px;background:var(--pink);color:#fff;font-weight:700} .total .sum{font-size:min(64px,12vh)} .total .sum i{font-size:.4em} .facts-list li{padding:12px 4px;border-bottom:2px solid var(--mist);overflow-wrap:anywhere} .facts-list li:last-child{border:0} .facts-list b,.facts-list span{display:block} .facts-list span{color:var(--soft)}
  .setup{padding:20px 20px 90px} .setup section{display:flex;flex-direction:column;gap:12px;padding-bottom:28px} .setup h2{font-size:calc(34px*var(--hs))} .setup .more{padding:0} .setup .chip{background:var(--mist)} .setup .chip[aria-pressed=true]{background:var(--ink)} .setup .lead{font-weight:700} .setup .ing{padding:4px 0;flex:1;min-width:0} .shop{display:flex;align-items:center;gap:8px;min-height:64px} .shop .up{background:var(--mist)}
  .pair{display:flex;flex-direction:column;gap:6px} .pair label{font-weight:700} .alt.bad{color:var(--bad)} .note{position:absolute;inset:auto 16px 16px;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:6px 18px 6px 6px;border-radius:18px;background:var(--ink);color:#fff;font-weight:600} .note button{min-height:44px;padding:0 14px;color:var(--sun);font-weight:800}
  .faults li{border-bottom:2px solid var(--mist)} .faults .main{width:100%;padding:10px 0} .faults .name{-webkit-line-clamp:3} .told{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:0 0 14px;font-size:var(--t1);overflow-wrap:anywhere} .told ul{padding-inline-start:12px} .told ul li{border:0;color:var(--soft)}
  .report h2{font-size:calc(40px*var(--hs))} .report .roll{padding:0 20px;min-height:120px;display:flex;flex-direction:column;gap:12px} .report .roll>*{flex:none} .report h3{margin:0;font-size:var(--t2)} .report .ing{padding:4px 0} .report textarea.field{height:calc(84px*var(--fs))} .preview{margin:0;padding:12px 16px;border-radius:16px;background:var(--mist);font:inherit;font-size:var(--t1);line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
  @media (max-height:640px){.peek{display:none} .show{flex-basis:290px} .head{padding:12px 20px 10px;gap:8px} .bar h1{font-size:calc(44px*var(--hs))} .bar h1.long{font-size:calc(36px*var(--hs))} .check{padding-top:10px;gap:8px} .check h2{font-size:calc(30px*var(--hs))} .total{padding:14px} [data-size="2"] .dock .cards{display:none} .title{padding-top:16px} .card .sum{font-size:calc(26px*var(--hs))} .dock footer{padding:10px 16px 12px;gap:8px}}
  @media (max-height:640px){.sheet.voice{max-height:97%;overflow-y:auto} .voice .top.hear{padding-top:14px} .orb{width:54px;height:54px;font-size:16px} .voice h2{font-size:calc(32px*var(--hs))} .voice .end{padding:8px 20px 12px;gap:8px} .voice .go,.voice .alt{min-height:48px}}
  @media (max-height:500px){.head .bar,.dock .cards{display:none}}
  @keyframes up{from{transform:translateY(60px)}} @keyframes pop{from{transform:scale(.8)}} @keyframes slide{from{transform:translateX(40px)}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
})();

(() => {
  const {ink,primary,accent,font}=globalThis.Sal.brand;
  globalThis.Sal.css += `
  .panel,.tab{--ink:${ink};--pink:${primary};--sun:${accent};--mist:#f3f1fb;--soft:#655d7b;--deep:#32275a;font-family:${font};--big:${font}}
  .panel,.shopping,.shopping .dock footer{background:#faf9ff;color:var(--ink)}
  .panel.app{max-width:680px;width:100%}
  .panel h1,.panel h2{font:800 calc(30px * var(--hs))/1.12 ${font};letter-spacing:-.6px}
  .panel h2{font-size:calc(25px * var(--hs))}
  .shopping .head{padding:26px 18px 8px;gap:10px}
  .shopping .bar{gap:6px;margin-bottom:8px}
  .logo,.shareList,.between,.links,.journey label{display:flex;align-items:center;gap:7px}
  .logo{margin-left:auto;font-size:22px;font-weight:800;letter-spacing:-1px;color:var(--pink)}
  .logo svg{width:35px;height:35px}
  .shopping .round,.shareList{width:44px;height:44px;color:var(--ink);background:white;border:1px solid #e5e1f2}
  .shareList{width:auto;border-radius:22px;padding:0 12px;font-weight:700;font-size:var(--t1)}
  .shareList svg{width:18px}
  .shopping .add{border:1px solid #d9d4ed;box-shadow:0 5px 15px #30216909}
  .shopping .add:focus-within{outline:2px solid var(--pink)}
  .shopping:has(.none:not([hidden])) textarea{min-height:118px}
  .shopping .add button{background:var(--pink);color:white} .shopping .add .cam{background:#f4f2fc;color:var(--ink)}
  .network{align-self:flex-start;min-height:44px;font-weight:700;color:var(--pink)}
  .network:before{content:'חיפוש ב־';color:var(--soft);font-weight:500}
  .shopping .list{border-radius:24px 24px 0 0;border-top:1px solid #ebe8f5}
  .shopping .none{padding:20px;align-items:stretch;text-align:start;gap:16px}
  .shopping .none p{max-width:none;color:var(--soft)}
  .shopping .none .quick{margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
  .shopping .none .quick button{background:#f4f2fc;color:var(--ink);padding:8px 14px;min-height:44px;border-radius:15px}
  .shopping .none .quick button[aria-pressed=true]{background:var(--sun)}
  .shopping .list>.link{display:block;margin:4px auto;color:var(--soft)}
  .shopping .row{border-bottom:1px solid #eeeaf4}
  .source{display:block;font-size:var(--t1);color:var(--pink)}
  .storeLines{display:grid;gap:4px}
  .like{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:center;font-size:var(--t1);color:var(--soft);padding-inline:12px} .like.odd span:first-child{font-weight:700;color:var(--ink)} .cost .per{display:block;font-style:normal;font-weight:400;font-size:.68em;line-height:1.1}
  .storeLine,.overview{display:flex;align-items:center;gap:8px;justify-content:space-between;padding:9px 12px;min-height:44px;border-radius:12px;background:#f6f5fa;font-size:var(--t1);text-align:end}
  .storeLine b,.overview b{flex:none}
  .storeLine[aria-pressed=true]{background:#efebff;color:var(--pink);box-shadow:inset 0 0 0 1px #c7baf6}
  .issues{background:#fff3d4;color:#563a08;border-radius:12px;padding:10px;font-size:var(--t1)}
  .shopping .row.off{background:#fffaeb}
  .shopping .more{padding-inline-start:0}
  .shopping .chip{min-height:44px}
  .shopping .dock footer{border-top:1px solid #e8e5f2;padding:10px 16px 14px;text-align:center;gap:8px}
  .shopping .dock :focus-visible{outline-color:var(--ink)}
  .stay{background:var(--sun);color:var(--ink);padding:10px 16px;font-size:.93em;text-align:start;max-height:30vh;overflow-y:auto} .stay p{margin:0} .stay p+p{margin-top:6px} .told-site .stays{font-weight:700}
  .journey{padding:18px 18px max(16px,env(safe-area-inset-bottom));gap:14px}
  .flow,.offer{display:flex;flex-direction:column;gap:13px;overflow-wrap:anywhere}
  .flow{overflow:auto;padding:4px;overscroll-behavior:contain}
  .flow>*{flex-shrink:0}
  .flow .small{color:var(--soft)}
  .flow textarea{height:180px;padding:12px;border:1px solid #d1cde4;border-radius:16px}
  .journey label,.journey summary{min-height:44px;cursor:pointer;font-weight:700}
  .journey summary{padding:10px 0;color:var(--pink)}
  .journey input{width:22px;height:22px;accent-color:var(--pink)}
  .offer{border:1px solid #ddd8ee;background:#faf9ff;padding:15px;border-radius:18px;gap:5px}
  .between,.links{justify-content:space-between;flex-wrap:wrap}
  .between{font-size:var(--t3)}
  .links{font-size:var(--t1)}
  .detail{padding:10px 0;border-top:1px solid #e1dff0}
  .journey a.alt{display:grid;place-content:center;text-decoration:none}
  .journey>.alt{flex:none}
  @media(max-height:540px){.shopping .head{padding:6px 12px;gap:0}.shopping .head h1,.shopping .head p,.shopping .network,.shopping .bar{display:none}.shopping .add textarea{min-height:44px!important;max-height:74px}.shopping .dock footer p{display:none}}
  @media(max-width:360px){.shopping .thumb{display:none}.shopping .head{padding-inline:10px}.shopping .row{padding-inline:9px}.shopping .logo{font-size:17px}.shopping .shareList{padding:0 6px}.shopping .bar{gap:4px}.shopping .shareList .ic{display:none}}
  `;
})();
globalThis.Sal.css += `
.infoLinks{display:none}
@media(min-width:760px){
  .app .infoLinks{display:flex;flex-wrap:wrap;gap:14px;justify-content:center;padding:12px;font-size:var(--t1)}
  .app .infoLinks a{min-height:44px;display:flex;align-items:center}
  .app .shopping .list>.link{display:none}
}
`;
