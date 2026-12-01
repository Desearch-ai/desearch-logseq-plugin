// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
const storageKey = "desearch-logseq-plugin.api-key.v1";

// Deliberately independent of Logseq's settings bridge and settings-change logger.
export function credentialStore(getStorage) {
  return {
    read() {
      return getStorage().getItem(storageKey) || "";
    },
    save(value) {
      const key = value.trim();
      if (!key) throw new Error("Enter an API key.");
      getStorage().setItem(storageKey, key);
    },
    clear() {
      getStorage().removeItem(storageKey);
    },
  };
}

export function mountKeySettings(document, store) {
  const input = document.getElementById("api-key");
  const message = document.getElementById("key-status");
  const panel = document.getElementById("key-settings");
  const refresh = () => {
    input.value = "";
    try {
      message.textContent = store.read()
        ? "An API key is saved on this device. Enter a key to replace it."
        : "No API key is saved on this device.";
    } catch {
      message.textContent = "Local credential storage is unavailable.";
    }
  };
  document.getElementById("settings").addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    refresh();
    if (!panel.hidden) input.focus();
  });
  document.getElementById("key-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      store.save(input.value);
      refresh();
    } catch {
      input.value = "";
      message.textContent =
        "Could not save the key. Check local storage and try again.";
    }
  });
  document.getElementById("clear-key").addEventListener("click", () => {
    try {
      store.clear();
      refresh();
    } catch {
      input.value = "";
      message.textContent =
        "Could not clear the key. Check local storage and try again.";
    }
  });
  refresh();
}
