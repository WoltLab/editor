/**
 * WebKit may leave the anchor or focus past the end of its node after the
 * contents were removed, even though the range of the selection is correct.
 * The renderer only looks at the range and does not update the DOM selection,
 * causing Safari to scroll to the top of the page and to hide the caret.
 *
 * See https://github.com/ckeditor/ckeditor5/issues/14555
 *
 * @author Alexander Ebert
 * @copyright 2001-2026 WoltLab GmbH
 * @license LGPL-2.1-or-later
 */

import { ViewDomConverter } from "@ckeditor/ckeditor5-engine";

function isOutOfBounds(node: Node | null, offset: number): boolean {
  // The node is `null` if the selection does not contain any ranges.
  if (node === null) {
    return false;
  }

  const length =
    node instanceof CharacterData ? node.length : node.childNodes.length;

  return offset > length;
}

const isDomSelectionCorrect = ViewDomConverter.prototype.isDomSelectionCorrect;

ViewDomConverter.prototype.isDomSelectionCorrect = function (
  this: ViewDomConverter,
  domSelection: Selection,
): boolean {
  if (
    isOutOfBounds(domSelection.anchorNode, domSelection.anchorOffset) ||
    isOutOfBounds(domSelection.focusNode, domSelection.focusOffset)
  ) {
    return false;
  }

  return isDomSelectionCorrect.call(this, domSelection);
};
