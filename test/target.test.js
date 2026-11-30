// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { insertionTarget } from "../plugin/target.js";

test("block context action preserves the explicit target after focus is lost", async () => {
  const editor = {
    getBlock: async (uuid) => ({ uuid }),
    getCurrentBlock: async () => {
      throw new Error("No editor focus");
    },
  };
  assert.equal(
    await insertionTarget(editor, "selected-block"),
    "selected-block",
  );
});
test("missing explicit block never falls back to an unrelated current block", async () => {
  const editor = {
    getBlock: async () => null,
    getCurrentBlock: async () => ({ uuid: "other" }),
  };
  assert.equal(await insertionTarget(editor, "deleted-block"), undefined);
});
test("toolbar uses a current block or one selected block, without guessing among several", async () => {
  const editor = {
    getCurrentBlock: async () => ({ uuid: "editing" }),
    getSelectedBlocks: async () => [{ uuid: "selected" }],
  };
  assert.equal(await insertionTarget(editor), "editing");
  editor.getCurrentBlock = async () => null;
  assert.equal(await insertionTarget(editor), "selected");
  editor.getSelectedBlocks = async () => [{ uuid: "a" }, { uuid: "b" }];
  assert.equal(await insertionTarget(editor), undefined);
  editor.getSelectedBlocks = async () => null;
  assert.equal(await insertionTarget(editor), undefined);
});
