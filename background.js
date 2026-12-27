// לחיצה על הסמל: באתר של רשת נתמכת פותחת/סוגרת את הפאנל, אחרת פותחת את האתר.
const HOME = 'https://www.shufersal.co.il/online/he/#sal';
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url?.startsWith('https://www.shufersal.co.il/online/')) {
    try { await chrome.tabs.sendMessage(tab.id, 'sal:toggle'); return; } catch { /* הדף נטען לפני התוסף */ }
    await chrome.tabs.reload(tab.id);
    return;
  }
  chrome.tabs.create({ url: HOME });
});
