// Which fonts a browser really drew a page with, shared by the tests of the
// public build and of the draft build.
import type { Page } from "@playwright/test";

/**
 * The fonts a browser really used for the text in the elements, by name. It
 * answers for the text near an element only, so every element is asked.
 */
export async function fontsUsed(page: Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeIds } = await session.send("DOM.querySelectorAll", {
    nodeId: root.nodeId,
    selector,
  });
  const own = new Set<string>();
  const foreign = new Set<string>();
  for (const nodeId of nodeIds) {
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    for (const font of fonts) {
      (font.isCustomFont ? own : foreign).add(font.familyName);
    }
  }
  await session.detach();
  return { own: [...own], foreign: [...foreign] };
}
