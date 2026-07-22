function injectScript(file_path, tag) {
  var node = document.getElementsByTagName(tag)[0];
  var script = document.createElement("script");
  script.setAttribute("type", "text/javascript");
  script.setAttribute("src", file_path);
  node.appendChild(script);
}

function notifyPageExtensionState(enabled) {
  window.postMessage(
    {
      source: "ANF_EXTENSION_CONTROL",
      enabled,
    },
    window.location.origin
  );
}

async function injectPageScripts() {
  const storage = await chrome.storage.local.get(["extensionEnabled"]);
  if (storage.extensionEnabled === false) {
    notifyPageExtensionState(false);
    return;
  }

  injectScript(chrome.runtime.getURL("forge.min.js"), "body");
  injectScript(chrome.runtime.getURL("content.js"), "body");
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes.extensionEnabled) return;

  const enabled = changes.extensionEnabled.newValue !== false;
  notifyPageExtensionState(enabled);
  if (enabled) window.location.reload();
});

injectPageScripts();

// Bridge page context -> extension service worker for status sync.
window.addEventListener("message", function (event) {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== "ANF_STATUS_EXTENSION") return;
  if (data.type !== "STATUS_UPDATE") return;

  chrome.runtime.sendMessage(
    {
      type: "ANF_STATUS_FROM_PAGE",
      payload: data.payload,
    },
    function () {
      // Ignore runtime errors when service worker is sleeping/restarting.
      void chrome.runtime.lastError;
    }
  );
});
