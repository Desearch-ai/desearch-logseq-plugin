// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
// An explicit block-menu UUID survives focus changes. Never reuse a previous target.
export async function insertionTarget(editor, blockUUID) {
  if (typeof blockUUID === "string" && blockUUID) {
    return (await editor.getBlock(blockUUID))?.uuid;
  }
  const current = await editor.getCurrentBlock();
  if (current?.uuid) return current.uuid;
  const selected = await editor.getSelectedBlocks();
  return selected?.length === 1 ? selected[0].uuid : undefined;
}
