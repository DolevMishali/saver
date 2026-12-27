// רץ בלשונית של אתר הרשת ומבצע בה את הבקשות של דף האפליקציה (app.html), עם החיבור הקיים של המשתמש.
(() => {
  const chain = globalThis.Sal.chains.shufersal, ALLOWED = ['search', 'add', 'loggedIn'];
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (sender.id !== chrome.runtime.id || m?.sal !== chain.id) return;
    if (m.method === 'ping') { reply({ ok: true }); return; }
    if (!ALLOWED.includes(m.method)) return;
    chain[m.method](...m.args).then((value) => reply({ ok: true, value }), (e) => reply({ ok: false, error: e.message }));
    return true;   // התשובה תגיע בהמשך
  });
})();
