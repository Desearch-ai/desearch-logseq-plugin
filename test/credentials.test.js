// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { credentialStore, mountKeySettings } from "../plugin/credentials.js";

function fixture() {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id))
        elements.set(id, {
          value: "",
          textContent: "",
          hidden: true,
          addEventListener(type, fn) {
            this[type] = fn;
          },
          focus() {},
        });
      return elements.get(id);
    },
  };
  return { storage, document, get: (id) => document.getElementById(id) };
}

test("key UI saves across controller reload, clears input and stored key without echo", () => {
  const { storage, document, get } = fixture();
  const canary = "invalid-generated-test-key";
  mountKeySettings(
    document,
    credentialStore(() => storage),
  );
  get("settings").click();
  get("api-key").value = canary;
  get("key-form").submit({ preventDefault() {} });
  assert.equal(get("api-key").value, "");
  const reloaded = credentialStore(() => storage);
  assert.equal(reloaded.read(), canary);
  mountKeySettings(document, reloaded);
  assert.match(get("key-status").textContent, /key is saved/);
  assert.ok(!get("key-status").textContent.includes(canary));
  get("clear-key").click();
  assert.equal(credentialStore(() => storage).read(), "");
  assert.match(get("key-status").textContent, /No API key/);
});

test("storage failures and blank keys produce controlled output without key echo", () => {
  const { document, get } = fixture();
  const canary = "invalid-generated-failure-key";
  mountKeySettings(
    document,
    credentialStore(() => {
      throw new Error(canary);
    }),
  );
  get("api-key").value = canary;
  get("key-form").submit({ preventDefault() {} });
  assert.match(get("key-status").textContent, /Could not save/);
  assert.equal(get("api-key").value, "");
  assert.ok(!get("key-status").textContent.includes(canary));
  get("clear-key").click();
  assert.match(get("key-status").textContent, /Could not clear/);
  assert.throws(
    () => credentialStore(() => ({})).save("  "),
    /Enter an API key/,
  );
});
