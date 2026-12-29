// חלון הכניסה לרשת. הסיסמה מוקלדת בדף של הרשת עצמה, ולא עוברת דרך Saver.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, draw, heading } = Sal.ui;
  const LOCK =
    '<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="48" fill="#ffe94a"/><path d="M34 44V34c0-19 28-19 28 0v10" fill="none" stroke="#2b0f3a" stroke-width="7"/><rect x="25" y="42" width="46" height="34" rx="9" fill="#d91c63"/><path d="M48 54v10" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>';
  Sal.parts.login = (desk) => {
    const { chain, sheet, report } = desk;

    function loginSheet(id, { title, text, strong, yes, no, done }) {
      let close,
        fault = null,
        settled = false;
      const finish = (...a) => {
        if (settled) return;
        settled = true;
        done(...a);
      }; // ביטול חלון הכניסה מבטל גם מילוי שיגיע מה-callback אחר כך
      const trouble = h('button', { className: 'link small', hidden: true, onclick: () => report(fault) }, 'דיווח על תקלה');
      const status = h('p', { role: 'status' }, text),
        go = h(
          'button',
          {
            className: 'go',
            onclick: () => {
              go.disabled = true;
              trouble.hidden = true;
              status.textContent = `פותח את הכניסה של ${chain(id).name}…`;
              Sal.log.step('login', { kind: 'start', store: id });
              chain(id).login(async (how) => {
                status.textContent = 'בודק שהכניסה הצליחה…';
                let failed = null;
                const inNow = await chain(id)
                  .loggedIn()
                  .catch((e) => {
                    failed = e;
                    return false;
                  });
                if (settled) return;
                if (inNow) {
                  Sal.log.step('login', { kind: 'ok', store: id, ms: how?.ms });
                  close();
                  finish(true);
                  return;
                }
                fault = Sal.log.fault('login', {
                  ...how,
                  ...failed?.info,
                  kind: 'unfinished',
                  store: id,
                  checkFailed: !!failed || !!how?.checkFailed
                });
                trouble.hidden = false;
                status.textContent = 'הכניסה לא הושלמה. אפשר לנסות שוב.';
                go.disabled = false;
              });
            }
          },
          yes
        );
      close = sheet(
        title,
        'talk',
        (shut) => [
          h(
            'div',
            { className: 'top' },
            draw(LOCK, 'lock'),
            heading('h2', title),
            status,
            trouble,
            h('p', { className: 'small' }, `הסיסמה מוקלדת בדף של ${chain(id).name}, ולא עוברת דרכנו.`),
            strong && h('p', {}, h('b', {}, strong))
          ),
          h(
            'div',
            { className: 'end' },
            go,
            h(
              'button',
              {
                className: 'alt',
                onclick: () => {
                  shut();
                  finish(false, true);
                }
              },
              no
            )
          )
        ],
        () => finish(false)
      );
    }

    return { loginSheet };
  };
})();
