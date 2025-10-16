const STATE_KEY = 'sharedAccessState';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'get-state') {
    chrome.storage.session.get(STATE_KEY).then((items) => {
      sendResponse(items[STATE_KEY] ?? null);
    });
    return true;
  }

  if (message?.type === 'set-state') {
    chrome.storage.session.set({ [STATE_KEY]: message.data ?? null });
    sendResponse({ ok: true });
  }
  return false;
});
