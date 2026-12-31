const API_BASE = "https://REPLACE-WITH-YOUR-RENDER-API.onrender.com/api/v1";

const VERDICT_TEXT = {
  high_risk: "High risk",
  suspicious: "Be careful",
  no_strong_signs: "No strong warning signs",
};

const subjectEl = document.getElementById("subject");
const checkButton = document.getElementById("check");
const outputEl = document.getElementById("output");

let currentUrl = null;
let currentTabId = null;

function renderResult(data) {
  outputEl.replaceChildren();
  const box = document.createElement("div");
  box.className = `verdict ${data.verdict}`;
  box.textContent = `${VERDICT_TEXT[data.verdict] || data.verdict} · score ${data.score}/100`;
  outputEl.appendChild(box);

  const list = document.createElement("ul");
  for (const signal of data.signals) {
    if (signal.points <= 0) continue;
    const item = document.createElement("li");
    item.textContent = signal.message;
    list.appendChild(item);
  }
  if (list.childElementCount > 0) outputEl.appendChild(list);

  const advice = document.createElement("p");
  advice.textContent = data.advice;
  outputEl.appendChild(advice);

  const note = document.createElement("p");
  note.textContent = "A low score does not mean safe. Report fraud on cybercrime.gov.in or call 1930.";
  outputEl.appendChild(note);
}

function renderError(message) {
  outputEl.replaceChildren();
  const box = document.createElement("div");
  box.className = "verdict high_risk";
  box.textContent = message;
  outputEl.appendChild(box);
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (!tab || !tab.url || !tab.url.startsWith("http")) {
    subjectEl.textContent = "This tab is not a website link.";
    return;
  }
  currentUrl = tab.url;
  currentTabId = tab.id;
  subjectEl.textContent = currentUrl;
  checkButton.disabled = false;
});

checkButton.addEventListener("click", async () => {
  if (!currentUrl) return;
  checkButton.disabled = true;
  checkButton.textContent = "Checking…";
  try {
    const response = await fetch(`${API_BASE}/scan/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: currentUrl.slice(0, 2048) }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error((data && data.error && data.error.message) || "Check failed.");
    }
    renderResult(data);
    await chrome.storage.local.set({ lastResult: { url: currentUrl, result: data } });
    if (currentTabId !== undefined) {
      const badge = data.verdict === "high_risk" ? "!" : data.verdict === "suspicious" ? "?" : "i";
      const color = data.verdict === "high_risk" ? "#b91c1c" : data.verdict === "suspicious" ? "#b45309" : "#0f766e";
      chrome.action.setBadgeText({ tabId: currentTabId, text: badge });
      chrome.action.setBadgeBackgroundColor({ tabId: currentTabId, color });
    }
  } catch (error) {
    renderError(error.message || "Could not reach the ScamShield API.");
  } finally {
    checkButton.disabled = false;
    checkButton.textContent = "Check this link";
  }
});
