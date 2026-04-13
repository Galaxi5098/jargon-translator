// Corporate Jargon Translator - Background Service Worker

// Default settings
chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(["enabled", "mode"]);
  await chrome.storage.local.set({
    enabled: data.enabled !== undefined ? data.enabled : true,
    mode: data.mode || "highlight"
  });
});

// Track jargon count per tab
const tabCounts = {};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getSettings") {
    chrome.storage.local.get(["enabled", "mode"]).then(sendResponse);
    return true;
  }

  if (message.type === "setCount") {
    const tabId = sender.tab?.id;
    if (tabId) {
      tabCounts[tabId] = message.count;

      // Update badge
      const count = message.count;
      if (count > 0) {
        chrome.action.setBadgeText({ text: String(count), tabId });
        chrome.action.setBadgeBackgroundColor({ color: "#ff9800", tabId });
      } else {
        chrome.action.setBadgeText({ text: "", tabId });
      }
    }
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "getCount") {
    const tabId = message.tabId;
    sendResponse({ count: tabCounts[tabId] || 0 });
    return true;
  }
});

// Clean up on tab close
chrome.tabs.onRemoved.addListener((tabId) => {
  delete tabCounts[tabId];
});
