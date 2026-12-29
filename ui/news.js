// "מה השתנה", רגע לפני המילוי: מסך אחד עם כל מה שהשתנה מאז הבדיקה הקודמת. שום דבר עוד לא נשלח לסל.
// מה השתנה נקבע ב-engines/fill.js.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, heading } = Sal.ui, { near } = Sal.line;

  Sal.parts.news = (desk) => {
    const { chain, view, home, start, check, report, filler } = desk;

    function titleOf({ open, before, after, about, branch, missed, lines }, moved) {
      if (open) return open === 1 ? 'מוצר אחד כבר לא זמין' : `${open} מוצרים כבר לא זמינים`;
      if (moved) return `הסל ${after > before ? 'עלה' : 'ירד'} מ-${near(before, about)} ל-${near(after, about)}`;
      return missed.length && !lines.length && !branch ? 'לא הצלחתי לבדוק שוב' : 'משהו השתנה מאז הבדיקה';
    }

    function showNews(id, news) {
      const { lines, open, before, after, branch, missed, cheaper, unsure, error, fault } = news, shop = chain(id).name;
      const moved = Math.abs(after - before) >= .005, other = cheaper && chain(cheaper.id).name;
      function go() {
        filler.vouch(news);
        const list = filler.toCheck(id);
        if (list.length) check(id, list, false); else desk.fill(id);
      }
      const names = missed.length > 3 ? `${missed.slice(0, 3).join(', ')} ועוד ${missed.length - 3}` : missed.join(', ');
      const scope = cheaper && (cheaper.whole ? (cheaper.delivered ? 'כולל משלוח' : 'לפני משלוח') : `ב-${cheaper.count} מתוך ${cheaper.total} מוצרים, לפני משלוח`);
      const onward = (className) => h('button', { className, onclick: go }, missed.length ? 'להמשיך לפי המחיר הקודם' : open ? 'לבדיקת מה שחסר' : `להמשיך ב${shop}`);
      const head = heading('h1', titleOf(news, moved));
      head.className = 'long';
      Sal.back = () => { home(); return true; };
      view('news', h('div', { className: 'screen' },
        h('header', { className: 'head' }, h('div', { className: 'bar' }, head),
          h('p', { className: 'small', role: 'status' }, `${shop}, רגע לפני המילוי. שום דבר עוד לא נכנס לסל.`)),
        h('main', { className: 'roll list check' },
          moved && !open && h('p', { className: 'small' }, 'סכום המוצרים, לפני משלוח.'),
          cheaper && h('div', { className: 'why' }, h('p', {}, `עכשיו ${other} זול ב${cheaper.about ? '' : '-'}${near(cheaper.gap, cheaper.about)}`), h('p', {}, `${scope}. איפה למלא?`)),
          unsure && h('p', {}, `ייתכן ש${chain(unsure).name} זול יותר עכשיו, אבל לא הצלחתי לבדוק שם שוב.`),
          branch && h('p', {}, `הסניף התחלף: ${branch.from}, ועכשיו ${branch.to}. המחירים והמלאי הם של הסניף החדש.`),
          lines.length > 0 && h('ul', { className: 'facts-list' }, lines.map((x) => h('li', {}, h('b', {}, x.name), h('span', {}, x.text)))),
          missed.length > 0 && h('div', { className: 'why' }, h('p', {}, `לא נבדקו שוב: ${names}`), h('p', {}, `${error ?? 'הבדיקה נעצרה'}. המוצרים נשארו ברשימה, עם המחיר הקודם.`))),
        h('div', { className: 'dock' }, h('footer', {},
          missed.length > 0 && h('button', { className: 'go', onclick: () => desk.fill(id) }, 'לבדוק שוב'),
          cheaper && h('button', { className: 'go', onclick: () => start(cheaper.id) }, `למלא ב${other}`),
          missed.length || cheaper ? h('div', { className: 'act' }, onward('side wide')) : onward('go'),
          h('div', { className: 'act' }, h('button', { className: 'side wide', onclick: home }, 'חזרה לרשימה'),
            fault && h('button', { className: 'side wide', onclick: () => report(fault) }, 'דיווח על תקלה'))))));
    }
    return { showNews };
  };
})();
