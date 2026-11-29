/**
 * Intercepts files being dropped into the editor and forwards the upload
 * request to configurable backends.
 *
 * @author Alexander Ebert
 * @copyright 2001-2023 WoltLab GmbH
 * @license LGPL-2.1-or-later
 * @since 6.0
 */

import { Plugin } from "@ckeditor/ckeditor5-core";
import { createImageTypeRegExp } from "@ckeditor/ckeditor5-image";
import { FileRepository } from "@ckeditor/ckeditor5-upload";
import {
  WoltlabUploadAdapter,
  WoltlabUploadResult,
} from "./woltlabuploadadapter";

import type {
  ClipboardInputEventData,
  ViewDocumentClipboardInputEvent,
} from "@ckeditor/ckeditor5-clipboard";
import type { EventInfo } from "@ckeditor/ckeditor5-utils";
import type { FileLoader } from "ckeditor5";

export class WoltlabUpload extends Plugin {
  static get pluginName() {
    return "WoltlabUpload";
  }

  static get requires() {
    return [FileRepository];
  }

  init() {
    const { config, editing, plugins } = this.editor;

    const options = config.get("woltlabUpload") as WoltlabUploadConfig;

    if (!options || typeof options.uploadImage !== "function") {
      return;
    }

    // CKEditor does not come with an upload adapter, therefore
    // we need to register our own that offloads the uploads
    // to our own API through a callback in the editor config.
    plugins.get(FileRepository).createUploadAdapter = (loader: FileLoader) => {
      return new WoltlabUploadAdapter(loader, options);
    };

    // Runs ahead of the upstream image upload listener, which ignores the
    // files whenever the clipboard also carries HTML.
    this.listenTo<ViewDocumentClipboardInputEvent>(
      editing.view.document,
      "clipboardInput",
      (event, data) => {
        this.#uploadCopiedImage(event, data);
      },
      { priority: "high" },
    );

    if (typeof options.uploadOther !== "function") {
      return;
    }

    this.listenTo<ViewDocumentClipboardInputEvent>(
      editing.view.document,
      "clipboardInput",
      (event, data) => {
        if (event.stop.called) {
          return;
        }

        const { dataTransfer, method } = data;
        if (method !== "drop") {
          return;
        }

        for (const file of dataTransfer.files) {
          if (file !== null) {
            options.uploadOther(file);
          }
        }

        event.stop();
      },
      { priority: "lowest" },
    );
  }

  /**
   * "Copy image" in Chrome and Safari puts both the image file and an `<img>`
   * pointing to the original URL into the clipboard. Upload the file instead
   * of hotlinking the image, matching Firefox that only exposes the file.
   */
  #uploadCopiedImage(event: EventInfo, data: ClipboardInputEventData): void {
    const { dataTransfer, method } = data;
    if (method !== "paste" || dataTransfer.files.length !== 1) {
      return;
    }

    const command = this.editor.commands.get("uploadImage");
    if (command === undefined || !command.isEnabled) {
      return;
    }

    const [file] = dataTransfer.files;
    const imageTypes = createImageTypeRegExp(
      this.editor.config.get("image.upload.types")!,
    );
    if (file === null || !imageTypes.test(file.type)) {
      return;
    }

    if (!this.#isLoneImage(dataTransfer.getData("text/html"))) {
      return;
    }

    event.stop();

    this.editor.execute("uploadImage", { file });
  }

  #isLoneImage(html: string): boolean {
    if (html === "") {
      return false;
    }

    const doc = new DOMParser().parseFromString(html, "text/html");

    return (
      doc.querySelectorAll("img").length === 1 &&
      doc.body.textContent.trim() === ""
    );
  }
}

export default WoltlabUpload;

export type WoltlabUploadConfig = {
  uploadImage(
    file: File,
    abortController: AbortController,
  ): Promise<WoltlabUploadResult>;

  uploadOther(file: File): void;
};

declare module "@ckeditor/ckeditor5-core" {
  interface EditorConfig {
    woltlabUpload?: WoltlabUploadConfig;
  }
}
