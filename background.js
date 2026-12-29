// לחיצה על הסמל פותחת את דף האפליקציה, או עוברת אליו אם הוא כבר פתוח.
chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('app.html'), [open] = await chrome.tabs.query({ url });
  if (open) { await chrome.tabs.update(open.id, { active: true }); await chrome.windows.update(open.windowId, { focused: true }); }
  else await chrome.tabs.create({ url });
});
