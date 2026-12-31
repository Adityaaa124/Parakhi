const API_BASE = "https://REPLACE-WITH-YOUR-RENDER-API.onrender.com/api/v1";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "scamshield-check-link",
    title: "Check this link with ScamShield",
    contexts: ["link"],
  });
});

function badgeFor(verdict) {
  if (verdict === "high_risk") return { text: "!", color: "#b91c1c" };
  if (verdict === "suspicious") return { text: "?", color: "#b45309" };
  return { text: "i", color: "#0f766e" };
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
      chrome.action.setBadgeText({ tabId, text: badge.text });
      chrome.action.setBadgeBackgroundColor({ tabId, color: badge.color });
      chrome.action.setTitle({ tabId, title: `ScamShield: ${data.verdict.replace(/_/g, " ")} (${data.score}/100)` });
    }
    await chrome.storage.local.set({ lastResult: { url, result: data } });
  } catch (error) {
    await chrome.storage.local.set({ lastResult: { url, error: String(error.message || error) } });
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "scamshield-check-link" && info.linkUrl) {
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
