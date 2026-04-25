const HISTORY_KEY = "jt_web_history_v1";
const FAVORITES_KEY = "jt_web_favorites_v1";

const languages = [
  { code: "auto", label: "Detection automatique" },
  { code: "fr", label: "Francais" },
  { code: "en", label: "English" },
  { code: "es", label: "Espanol" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "pt", label: "Portugues" },
  { code: "ar", label: "Arabe" }
];

const fromLangEl = document.getElementById("fromLang");
const toLangEl = document.getElementById("toLang");
const sourceTextEl = document.getElementById("sourceText");
const translatedTextEl = document.getElementById("translatedText");
const translateBtn = document.getElementById("translateBtn");
const speakBtn = document.getElementById("speakBtn");
const favoriteBtn = document.getElementById("favoriteBtn");
const uploadBtn = document.getElementById("uploadBtn");
const fileInputEl = document.getElementById("fileInput");
const uploadInfoEl = document.getElementById("uploadInfo");
const historyListEl = document.getElementById("historyList");
const favoritesListEl = document.getElementById("favoritesList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

let history = readStorage(HISTORY_KEY);
let favorites = readStorage(FAVORITES_KEY);
let currentResult = null;

function init() {
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.min.js";
  }
  fillLanguageSelects();
  bindEvents();
  renderHistory();
  renderFavorites();
}

function fillLanguageSelects() {
  fromLangEl.innerHTML = "";
  toLangEl.innerHTML = "";

  languages.forEach((lang) => {
    const optionA = document.createElement("option");
    optionA.value = lang.code;
    optionA.textContent = lang.label;
    fromLangEl.appendChild(optionA);

    if (lang.code !== "auto") {
      const optionB = document.createElement("option");
      optionB.value = lang.code;
      optionB.textContent = lang.label;
      toLangEl.appendChild(optionB);
    }
  });

  fromLangEl.value = "auto";
  toLangEl.value = "fr";
}

function bindEvents() {
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => t.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(target).classList.add("active");
    });
  });

  translateBtn.addEventListener("click", handleTranslate);
  speakBtn.addEventListener("click", handleSpeak);
  favoriteBtn.addEventListener("click", handleFavorite);
  uploadBtn.addEventListener("click", () => fileInputEl.click());
  fileInputEl.addEventListener("change", handleFileUpload);
  clearHistoryBtn.addEventListener("click", () => {
    history = [];
    writeStorage(HISTORY_KEY, history);
    renderHistory();
  });
}

async function handleTranslate() {
  const text = sourceTextEl.value.trim();
  const from = fromLangEl.value;
  const to = toLangEl.value;

  if (!text) {
    alert("Veuillez entrer un texte.");
    return;
  }
  if (from === to && from !== "auto") {
    alert("Langue source et cible identiques.");
    return;
  }

  setButtonLoading(translateBtn, true);

  try {
    const translatedText = await translateViaAPI(text, from, to);
    translatedTextEl.textContent = translatedText;

    currentResult = {
      id: String(Date.now()),
      sourceText: text,
      translatedText,
      from,
      to,
      createdAt: new Date().toISOString()
    };

    history = [currentResult, ...history].slice(0, 100);
    writeStorage(HISTORY_KEY, history);
    renderHistory();
  } catch (error) {
    translatedTextEl.textContent = "Erreur: " + error.message;
  } finally {
    setButtonLoading(translateBtn, false);
  }
}

async function translateViaAPI(text, from, to) {
  const source = from === "auto" ? "en" : from;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${source}|${to}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("API indisponible");
  }
  const data = await res.json();
  if (!data || !data.responseData || !data.responseData.translatedText) {
    throw new Error("Reponse API invalide");
  }
  return data.responseData.translatedText;
}

function handleSpeak() {
  const text = currentResult?.translatedText || translatedTextEl.textContent;
  if (!text || text.startsWith("Aucune")) return;

  const voiceMap = {
    fr: "fr-FR",
    en: "en-US",
    es: "es-ES",
    de: "de-DE",
    it: "it-IT",
    pt: "pt-PT",
    ar: "ar-SA"
  };
  const lang = voiceMap[toLangEl.value] || "fr-FR";

  if (!("speechSynthesis" in window)) {
    alert("Lecture vocale non supportee par ce navigateur.");
    return;
  }

  setButtonLoading(speakBtn, true);
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 1;
  utterance.onend = () => setButtonLoading(speakBtn, false);
  utterance.onerror = () => setButtonLoading(speakBtn, false);
  window.speechSynthesis.speak(utterance);
}

async function handleFileUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    setButtonLoading(uploadBtn, true);
    uploadInfoEl.textContent = `Traitement: ${file.name}`;
    const extractedText = await extractTextFromFile(file);
    if (!extractedText.trim()) {
      throw new Error("Aucun texte detecte dans ce fichier.");
    }
    sourceTextEl.value = extractedText.trim();
    uploadInfoEl.textContent = `Texte extrait avec succes depuis: ${file.name}`;
  } catch (error) {
    uploadInfoEl.textContent = `Erreur: ${error.message}`;
    alert(error.message);
  } finally {
    setButtonLoading(uploadBtn, false);
    fileInputEl.value = "";
  }
}

async function extractTextFromFile(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith(".txt")) {
    return await file.text();
  }

  if (name.endsWith(".pdf")) {
    return await extractPdfText(file);
  }

  if (name.endsWith(".docx")) {
    return await extractDocxText(file);
  }

  if (name.endsWith(".doc")) {
    throw new Error("Le format .doc classique n'est pas supporte dans le navigateur. Utilisez .docx.");
  }

  if (file.type.startsWith("image/")) {
    return await extractImageText(file);
  }

  throw new Error("Format non supporte.");
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) {
    throw new Error("Moteur PDF indisponible.");
  }

  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let allText = "";

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    allText += `${pageText}\n`;
  }
  return allText;
}

async function extractDocxText(file) {
  if (!window.mammoth) {
    throw new Error("Moteur DOCX indisponible.");
  }
  const buffer = await file.arrayBuffer();
  const result = await window.mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value || "";
}

async function extractImageText(file) {
  if (!window.Tesseract) {
    throw new Error("OCR indisponible.");
  }

  const result = await window.Tesseract.recognize(file, "eng+fra");
  return result?.data?.text || "";
}

function handleFavorite() {
  if (!currentResult) {
    alert("Aucune traduction a ajouter.");
    return;
  }

  const exists = favorites.some(
    (f) =>
      f.sourceText === currentResult.sourceText &&
      f.translatedText === currentResult.translatedText &&
      f.from === currentResult.from &&
      f.to === currentResult.to
  );
  if (exists) {
    alert("Deja en favoris.");
    return;
  }

  favorites = [{ ...currentResult, id: String(Date.now()) }, ...favorites].slice(0, 100);
  writeStorage(FAVORITES_KEY, favorites);
  renderFavorites();
}

function renderHistory() {
  if (!history.length) {
    historyListEl.innerHTML = `<div class="empty">Aucun historique.</div>`;
    return;
  }

  historyListEl.innerHTML = history
    .map(
      (item) => `
      <div class="item">
        <div class="meta">${item.from} -> ${item.to} | ${new Date(item.createdAt).toLocaleString("fr-FR")}</div>
        <div class="src">${escapeHtml(item.sourceText)}</div>
        <div class="dst">${escapeHtml(item.translatedText)}</div>
      </div>
    `
    )
    .join("");
}

function renderFavorites() {
  if (!favorites.length) {
    favoritesListEl.innerHTML = `<div class="empty">Aucun favori.</div>`;
    return;
  }

  favoritesListEl.innerHTML = favorites
    .map(
      (item) => `
      <div class="item">
        <div class="meta">${item.from} -> ${item.to} | ${new Date(item.createdAt).toLocaleString("fr-FR")}</div>
        <div class="src">${escapeHtml(item.sourceText)}</div>
        <div class="dst">${escapeHtml(item.translatedText)}</div>
        <div class="item-actions">
          <button onclick="speakFavorite('${item.id}')">Lire</button>
          <button class="danger" onclick="removeFavorite('${item.id}')">Supprimer</button>
        </div>
      </div>
    `
    )
    .join("");
}

function speakFavorite(id) {
  const item = favorites.find((f) => f.id === id);
  if (!item) return;
  currentResult = item;
  toLangEl.value = item.to;
  translatedTextEl.textContent = item.translatedText;
  handleSpeak();
}

function removeFavorite(id) {
  favorites = favorites.filter((f) => f.id !== id);
  writeStorage(FAVORITES_KEY, favorites);
  renderFavorites();
}

function readStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function setButtonLoading(button, loading) {
  if (!button) return;
  button.disabled = loading;
  button.classList.toggle("loading", loading);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

window.speakFavorite = speakFavorite;
window.removeFavorite = removeFavorite;

init();
