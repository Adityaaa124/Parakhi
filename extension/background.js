const API_BASE = "https://REPLACE-WITH-YOUR-RENDER-API.onrender.com/api/v1";

const VERDICT_TEXT = {
  high_risk: "High risk",
  suspicious: "Be careful",
  no_strong_signs: "No strong signs",
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "parakhi-check-link",
    title: "Check this link with Parakhi",
    contexts: ["link"],
  });
});

function badgeFor(verdict) {
  if (verdict === "high_risk") return { text: "!", color: "#A61B1B" };
  if (verdict === "suspicious") return { text: "?", color: "#8A5300" };
  return { text: "i", color: "#0B5E57" };
}

async function checkLink(url, tabId) {
  try {
    const response = await fetch(`${API_BASE}/scan/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: url.slice(0, 2048) }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error((data && data.error && data.error.message) || "Check failed");
    }
    const badge = badgeFor(data.verdict);
    if (tabId !== undefined) {
      const label = VERDICT_TEXT[data.verdict] || "Check done";
      chrome.action.setBadgeText({ tabId, text: badge.text });
      chrome.action.setBadgeBackgroundColor({ tabId, color: badge.color });
      chrome.action.setTitle({ tabId, title: `Parakhi: ${label}` });
    }
    await chrome.storage.local.set({ lastResult: { url, result: data } });
  } catch (error) {
    await chrome.storage.local.set({ lastResult: { url, error: String(error.message || error) } });
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "parakhi-check-link" && info.linkUrl) {
    checkLink(info.linkUrl, tab && tab.id);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === "CHECK_URL" && message.url) {
    checkLink(message.url, message.tabId).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});
