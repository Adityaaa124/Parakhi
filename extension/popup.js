const API_BASE = "https://REPLACE-WITH-YOUR-RENDER-API.onrender.com/api/v1";

const VERDICT_META = {
  high_risk: { label: "High risk", lead: "This shows strong signs of a scam." },
  suspicious: { label: "Be careful", lead: "This has some warning signs." },
  no_strong_signs: { label: "No strong signs", lead: "Our checks found no strong warning signs." },
};

const ACTIONS = {
  high_risk: [
    "Stop here. Do not pay, click or share personal details.",
    "Report it on cybercrime.gov.in or call 1930.",
  ],
  suspicious: [
    "Pause. Check the sender and the payee using an official app or phone number.",
    "Do not share your OTP, PIN or personal details.",
  ],
  no_strong_signs: [
    "Check the sender and the payee yourself before you act.",
    "A low score is not a guarantee. New scams can pass every check.",
  ],
};

const BRAND_CODES = ["BRAND_LOOKALIKE", "BANK_DOMAIN_UNVERIFIED", "HYPHENATED_DOMAIN"];
const TWO_PART_SUFFIXES = ["co", "bank", "org", "net", "gov", "ac", "edu", "res", "nic", "firm", "gen", "ind"];

const subjectEl = document.getElementById("subject");
const checkButton = document.getElementById("check");
const outputEl = document.getElementById("output");

let currentUrl = null;
let currentTabId = null;

function highlightAddress(input, codes) {
  const trimmed = (input || "").trim();
  const match = trimmed.match(/^([a-z][a-z0-9+.-]*:\/\/)?([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i);
  if (!trimmed || !match) return [{ text: trimmed, suspect: false }];

  const scheme = match[1] || "";
  const authority = match[2] || "";
  const path = match[3] || "";
  const query = match[4] || "";
  const ranges = [];
  const authStart = scheme.length;
  const authEnd = authStart + authority.length;
  const pathStart = authEnd;
  const queryStart = pathStart + path.length;

  const at = authority.lastIndexOf("@");
  const userInfoLength = at >= 0 ? at + 1 : 0;
  if (codes.has("HIDDEN_ADDRESS") && at >= 0) ranges.push([authStart, authStart + userInfoLength]);

  const hostPort = authority.slice(userInfoLength);
  const host = hostPort.split(":")[0];
  const hostStart = authStart + userInfoLength;
  const hostEnd = hostStart + host.length;
  const labels = [];
  let position = hostStart;
  for (const label of host.split(".")) {
    labels.push({ text: label, start: position, end: position + label.length });
    position += label.length + 1;
  }

  if (labels.length > 0) {
    let suffixCount = 1;
    const secondLast = labels[labels.length - 2] ? labels[labels.length - 2].text.toLowerCase() : "";
    if (labels.length >= 3 && TWO_PART_SUFFIXES.includes(secondLast)) suffixCount = 2;
    const baseIndex = labels.length - suffixCount - 1;
    const tldStart = labels[labels.length - suffixCount].start;

    if (codes.has("IP_HOST") || codes.has("PUNYCODE_DOMAIN")) ranges.push([hostStart, hostEnd]);
    if (baseIndex >= 0 && BRAND_CODES.some((code) => codes.has(code))) {
      ranges.push([labels[baseIndex].start, labels[baseIndex].end]);
    }
    if (codes.has("MANY_SUBDOMAINS") && labels.length - suffixCount - 1 >= 2) {
      ranges.push([hostStart, tldStart - 1]);
    }
    if (codes.has("SUSPICIOUS_TLD")) ranges.push([tldStart, hostEnd]);
    if (codes.has("SHORTENER")) ranges.push([hostStart, hostEnd]);
  }
  if (codes.has("NO_HTTPS") && scheme) ranges.push([0, scheme.length]);
  if ((codes.has("URGENT_PATH") || codes.has("LONG_URL")) && queryStart + query.length > pathStart) {
    ranges.push([pathStart, queryStart + query.length]);
  }

  if (ranges.length === 0) return [{ text: trimmed, suspect: false }];

  const clamped = ranges
    .map(([start, end]) => [Math.max(0, start), Math.min(trimmed.length, end)])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of clamped) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push(range);
  }

  const parts = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: trimmed.slice(cursor, start), suspect: false });
    parts.push({ text: trimmed.slice(start, end), suspect: true });
    cursor = end;
  }
  if (cursor < trimmed.length) parts.push({ text: trimmed.slice(cursor), suspect: false });
  return parts;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderResult(data, inputUrl) {
  outputEl.replaceChildren();
  const meta = VERDICT_META[data.verdict] || { label: "Check done", lead: "" };
  const card = element("section", `result ${data.verdict}`);
  card.setAttribute("aria-label", "Result");

  card.appendChild(element("h2", "verdict-title", meta.label));
  if (meta.lead) card.appendChild(element("p", "verdict-lead", meta.lead));

  const codes = new Set((data.signals || []).map((signal) => signal.code));
  if (inputUrl) {
    const addressBox = element("div", "inset");
    addressBox.appendChild(element("span", "category", "Checked address"));
    const addressLine = element("p");
    for (const part of highlightAddress(inputUrl, codes)) {
      if (part.suspect) addressLine.appendChild(element("mark", "", part.text));
      else addressLine.appendChild(document.createTextNode(part.text));
    }
    addressBox.appendChild(addressLine);
    if (Array.from(addressLine.querySelectorAll("mark")).length > 0) {
      addressBox.appendChild(element("p", "hint", "The highlighted part is what raises a warning."));
    }
    card.appendChild(addressBox);
  }

  const actionsHeading = element("h2", "", "What to do now");
  card.appendChild(actionsHeading);
  const actionsList = element("ul");
  for (const action of ACTIONS[data.verdict] || []) {
    actionsList.appendChild(element("li", "", action));
  }
  card.appendChild(actionsList);
  if (data.verdict === "high_risk") {
    const actionRow = element("div", "actions");
    const call = element("a", "button emergency", "Call 1930");
    call.href = "tel:1930";
    const report = element("a", "button secondary", "Report on cybercrime.gov.in");
    report.href = "https://cybercrime.gov.in";
    report.target = "_blank";
    report.rel = "noreferrer noopener";
    actionRow.appendChild(call);
    actionRow.appendChild(report);
    card.appendChild(actionRow);
  }

  card.appendChild(element("h2", "", "Reasons"));
  const riskSignals = (data.signals || []).filter((signal) => signal.points > 0);
  if (riskSignals.length > 0) {
    const reasons = element("ul");
    for (const signal of riskSignals) {
      const item = element("li");
      item.appendChild(element("span", "category", signal.category || ""));
      item.appendChild(document.createTextNode(signal.message));
      reasons.appendChild(item);
    }
    card.appendChild(reasons);
  } else {
    card.appendChild(element("p", "", "No warning signs were found in the checks we run."));
  }

  const details = element("details");
  details.appendChild(element("summary", "", "Show details"));
  details.appendChild(element("p", "", `Score: ${data.score} out of 100`));
  for (const signal of data.signals || []) {
    const item = element("div", "detail-item");
    item.appendChild(
      element("p", "detail-code", `${signal.category || "Note"} · ${signal.code} · ${signal.points} points`),
    );
    if (signal.explanation) item.appendChild(element("p", "", signal.explanation));
    details.appendChild(item);
  }
  card.appendChild(details);

  outputEl.appendChild(card);
}

function renderError(message) {
  outputEl.replaceChildren(element("div", "error", message));
  outputEl.firstChild.setAttribute("role", "alert");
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
    renderResult(data, currentUrl);
    await chrome.storage.local.set({ lastResult: { url: currentUrl, result: data } });
    if (currentTabId !== undefined) {
      const badge = data.verdict === "high_risk" ? "!" : data.verdict === "suspicious" ? "?" : "i";
      const color = data.verdict === "high_risk" ? "#A61B1B" : data.verdict === "suspicious" ? "#8A5300" : "#0B5E57";
      const label = (VERDICT_META[data.verdict] || { label: "Check done" }).label;
      chrome.action.setBadgeText({ tabId: currentTabId, text: badge });
      chrome.action.setBadgeBackgroundColor({ tabId: currentTabId, color });
      chrome.action.setTitle({ tabId: currentTabId, title: `Parakhi: ${label}` });
    }
  } catch (error) {
    renderError(error.message || "Could not reach the Parakhi API.");
  } finally {
    checkButton.disabled = false;
    checkButton.textContent = "Check this link";
  }
});
