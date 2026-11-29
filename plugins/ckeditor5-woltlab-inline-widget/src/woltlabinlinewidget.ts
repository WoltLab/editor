/**
 * Firefox places the caret inside an inline widget when clicking into the
 * empty space after a widget that is the last child of its block, e.g. at
 * `<span class="image-inline" contenteditable="false"><img>[]</span>`. This
 * is mapped to a selection of the widget itself, preventing the caret from
 * being placed after the widget with the mouse. Typing replaces the widget.
 *
 * Positions inside an inline widget that are not part of a nested editable
 * are moved to the closest position outside of the widget.
 *
 * @author Alexander Ebert
 * @copyright 2001-2026 WoltLab GmbH
 * @license LGPL-2.1-or-later
 * @since 6.3
 */

import { Plugin } from "@ckeditor/ckeditor5-core";
import type {
  ViewDocumentObserverSelectionChangeEvent,
  ViewPosition,
} from "@ckeditor/ckeditor5-engine";
import { isWidget } from "@ckeditor/ckeditor5-widget";

export class WoltlabInlineWidget extends Plugin {
  static get pluginName() {
    return "WoltlabInlineWidget";
  }

  init() {
    const { document } = this.editor.editing.view;

    this.listenTo<ViewDocumentObserverSelectionChangeEvent>(
      document,
      "selectionChange",
      (_evt, { newSelection }) => {
        let hasChanged = false;
        const ranges = Array.from(newSelection.getRanges(), (range) => {
          const start = this.#getPositionOutsideOfInlineWidget(range.start);
          const end = this.#getPositionOutsideOfInlineWidget(range.end);
          if (start === range.start && end === range.end) {
            return range;
          }

          hasChanged = true;
          return this.editor.editing.view.createRange(start, end);
        });

        if (hasChanged) {
          newSelection.setTo(ranges, { backward: newSelection.isBackward });
        }
      },
      // Must run before the selection is converted into the model.
      { priority: "high" },
    );
  }

  #getPositionOutsideOfInlineWidget(position: ViewPosition): ViewPosition {
    const { mapper, view } = this.editor.editing;
    const { schema } = this.editor.model;

    for (const ancestor of position.getAncestors().reverse()) {
      if (ancestor.is("editableElement")) {
        return position;
      }

      if (!ancestor.is("element") || !isWidget(ancestor)) {
        continue;
      }

      const modelElement = mapper.toModelElement(ancestor);
      if (modelElement === undefined || !schema.isInline(modelElement)) {
        return position;
      }

      if (position.parent === ancestor && position.offset === 0) {
        return view.createPositionBefore(ancestor);
      }

      return view.createPositionAfter(ancestor);
    }

    return position;
  }
}

export default WoltlabInlineWidget;
