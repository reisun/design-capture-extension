"use strict";

const api = typeof browser !== "undefined" ? browser : chrome;

const btnGenerate = document.getElementById("btn-generate");
const btnCopy = document.getElementById("btn-copy");
const btnDownload = document.getElementById("btn-download");
const previewContainer = document.getElementById("preview-container");
const preview = document.getElementById("preview");
const status = document.getElementById("status");

let lastMarkdown = "";

function showStatus(msg, isError) {
  status.textContent = msg;
  status.className = isError ? "error" : "success";
  if (!isError) setTimeout(() => { status.textContent = ""; }, 3000);
}

btnGenerate.addEventListener("click", async () => {
  btnGenerate.disabled = true;
  btnGenerate.textContent = "Extracting...";
  status.textContent = "";
  previewContainer.style.display = "none";

  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab found.");

    const results = await api.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content/extractor.js"],
    });

    const data = results?.[0]?.result;
    if (!data) throw new Error("Failed to extract design data from this page.");

    lastMarkdown = MarkdownGenerator.generate(data);
    preview.textContent = lastMarkdown;
    previewContainer.style.display = "block";
    showStatus("Done!", false);
  } catch (err) {
    showStatus(err.message, true);
  } finally {
    btnGenerate.disabled = false;
    btnGenerate.textContent = "Generate DESIGN.md";
  }
});

btnCopy.addEventListener("click", async () => {
  if (!lastMarkdown) return;
  try {
    await navigator.clipboard.writeText(lastMarkdown);
    showStatus("Copied to clipboard!", false);
  } catch {
    showStatus("Copy failed. Try the download button instead.", true);
  }
});

btnDownload.addEventListener("click", () => {
  if (!lastMarkdown) return;
  const blob = new Blob([lastMarkdown], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "DESIGN.md";
  a.click();
  URL.revokeObjectURL(url);
  showStatus("Downloaded DESIGN.md", false);
});
