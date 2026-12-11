/**
 * Uploads files dropped onto the editor to the media system and offers a
 * button to edit media images.
 *
 * @author Alexander Ebert, Marcel Werk
 * @copyright 2001-2026 WoltLab GmbH
 * @license LGPL-2.1-or-later
 * @since 6.0
 */

import { Plugin } from "@ckeditor/ckeditor5-core";
import { IconPencil } from "@ckeditor/ckeditor5-icons";
import { Image, ImageUtils } from "@ckeditor/ckeditor5-image";
import { ButtonView } from "@ckeditor/ckeditor5-ui";
import { WoltlabMetacode } from "../../ckeditor5-woltlab-metacode";
import { WoltlabMediaEditCommand } from "./woltlabmediaeditcommand";

export class WoltlabMedia extends Plugin {
  static get pluginName() {
    return "WoltlabMedia";
  }

  static get requires() {
    return [Image, WoltlabMetacode, ImageUtils] as const;
  }

  init() {
    this.#setupImageElement();
    this.#setupEditButton();
  }

  #setupEditButton(): void {
    const { editor } = this;

    const command = new WoltlabMediaEditCommand(editor);
    editor.commands.add("woltlabMediaEdit", command);

    editor.ui.componentFactory.add("woltlabMediaEdit", (locale) => {
      const button = new ButtonView(locale);
      button.set({
        icon: IconPencil,
        label: editor.t("Edit media"),
        tooltip: true,
      });

      // The image toolbar is shared by all images, the button is only
      // relevant for images that have been inserted from the media system.
      button.bind("isEnabled").to(command, "isEnabled");
      button.bind("isVisible").to(command, "isEnabled");

      this.listenTo(button, "execute", () => {
        editor.execute("woltlabMediaEdit");
      });

      return button;
    });
  }

  #setupImageElement(): void {
    const { conversion, model } = this.editor;

    // We need to register a custom attribute to keep track of
    // images that have been uploaded as media..
    const { schema } = model;
    const imageTypes = ["imageBlock", "imageInline"];
    imageTypes.forEach((imageType) => {
      schema.extend(imageType, {
        allowAttributes: ["mediaId", "mediaSize"],
      });

      conversion.attributeToAttribute({
        model: {
          key: "classList",
          values: ["woltlabSuiteMedia"],
        },
        view: {
          woltlabSuiteMedia: {
            name: imageType === "imageBlock" ? "figure" : "img",
            key: "class",
            value: "woltlabSuiteMedia",
          },
        },
      });
    });

    const attributeMapping = new Map([
      ["mediaId", "data-media-id"],
      ["mediaSize", "data-media-size"],
    ]);
    const imageUtils = this.editor.plugins.get("ImageUtils");

    Array.from(attributeMapping.entries()).forEach(([model, view]) => {
      conversion.for("upcast").attributeToAttribute({
        view,
        model,
      });

      conversion.for("downcast").add((dispatcher) => {
        imageTypes.forEach((imageType) => {
          dispatcher.on(
            `attribute:${model}:${imageType}`,
            (evt, data, conversionApi) => {
              if (!conversionApi.consumable.consume(data.item, evt.name)) {
                return;
              }

              const viewWriter = conversionApi.writer;
              const img = imageUtils.findViewImgElement(
                conversionApi.mapper.toViewElement(data.item),
              );

              if (data.attributeNewValue !== null) {
                viewWriter.setAttribute(view, data.attributeNewValue, img);
              } else {
                viewWriter.removeAttribute(view, img);
              }
            },
          );
        });
      });
    });
  }
}

export type WoltlabMediaConfig = {
  /**
   * Offers the button to edit media images in the image toolbar.
   */
  edit?: boolean;
};

declare module "@ckeditor/ckeditor5-core" {
  interface EditorConfig {
    woltlabMedia?: WoltlabMediaConfig;
  }
}

export default WoltlabMedia;
