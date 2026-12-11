/**
 * Requests the edit dialog for the selected media image.
 *
 * The editor does not handle the editing itself, it fires an event on the
 * source element that carries the id of the media file instead. The listener
 * calls `refresh()` after the media file has been saved to reload the images
 * in case the file has been replaced.
 *
 * @author Marcel Werk
 * @copyright 2001-2026 WoltLab GmbH
 * @license LGPL-2.1-or-later
 * @since 6.3
 */

import { Command } from "@ckeditor/ckeditor5-core";
import { ImageUtils } from "@ckeditor/ckeditor5-image";

export type WoltlabMediaEditEventPayload = {
  mediaId: number;
  refresh: () => void;
};

export class WoltlabMediaEditCommand extends Command {
  declare value: number | undefined;

  override execute() {
    const mediaId = this.value;
    if (mediaId === undefined) {
      return;
    }

    const sourceElement = (this.editor as any).sourceElement as HTMLElement;
    sourceElement.dispatchEvent(
      new CustomEvent<WoltlabMediaEditEventPayload>("ckeditor5:edit-media", {
        detail: {
          mediaId,
          refresh: () => this.#refreshImages(mediaId),
        },
      }),
    );
  }

  override refresh() {
    this.value = this.#getSelectedMediaId();
    this.isEnabled = this.value !== undefined;
  }

  /**
   * The link of a media image is stable, a replaced file is only picked up
   * after the `src` has been changed.
   */
  #refreshImages(mediaId: number): void {
    const { model } = this.editor;
    const imageUtils: ImageUtils = this.editor.plugins.get("ImageUtils");
    const root = model.document.getRoot();
    if (root === null) {
      return;
    }

    model.enqueueChange({ isUndoable: false }, (writer) => {
      for (const { item } of model.createRangeIn(root)) {
        if (!item.is("element") || !imageUtils.isImage(item)) {
          continue;
        }
        if (parseInt(String(item.getAttribute("mediaId") ?? "")) !== mediaId) {
          continue;
        }

        const src = item.getAttribute("src");
        if (typeof src !== "string" || src === "") {
          continue;
        }

        const url = new URL(src, window.location.href);
        url.searchParams.set("v", Date.now().toString());
        writer.setAttribute("src", url.toString(), item);
      }
    });
  }

  #getSelectedMediaId(): number | undefined {
    if (this.editor.config.get("woltlabMedia")?.edit !== true) {
      return undefined;
    }

    const imageUtils: ImageUtils = this.editor.plugins.get("ImageUtils");
    const element = imageUtils.getClosestSelectedImageElement(
      this.editor.model.document.selection,
    );
    if (!element) {
      return undefined;
    }

    const mediaId = parseInt(String(element.getAttribute("mediaId") ?? ""));

    return mediaId > 0 ? mediaId : undefined;
  }
}

export default WoltlabMediaEditCommand;
