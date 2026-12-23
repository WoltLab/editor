/**
 * The live regions contain an `<ul>` that is empty unless there is something to
 * announce, which violates SC 1.3.1 of the WCAG 2.2. The list semantics serve
 * no purpose in a live region, therefore plain `<div>` elements are used.
 *
 * See https://github.com/ckeditor/ckeditor5/issues/18561
 *
 * @author Alexander Ebert
 * @copyright 2001-2026 WoltLab GmbH
 * @license LGPL-2.1-or-later
 */

import type { ViewDomConverter } from "@ckeditor/ckeditor5-engine";
import {
  AriaLiveAnnouncerRegionView,
  type AriaLiveAppendContentAttributes,
  type TemplateDefinition,
  View,
} from "@ckeditor/ckeditor5-ui";

// Same value as the constant in CKEditor, which is not exported.
const ANNOUNCEMENT_LIFETIME = 5_000;

type RegionViewInternals = {
  _domConverter: ViewDomConverter;
  _removalTimeouts: Set<ReturnType<typeof setTimeout>>;
};

AriaLiveAnnouncerRegionView.prototype.setTemplate = function (
  this: AriaLiveAnnouncerRegionView,
  definition: TemplateDefinition,
): void {
  const { children } = definition as { children: { tag: string }[] };
  children[0].tag = "div";

  View.prototype.setTemplate.call(this, definition);
};

AriaLiveAnnouncerRegionView.prototype.announce = function (
  this: AriaLiveAnnouncerRegionView,
  { announcement, isUnsafeHTML }: AriaLiveAppendContentAttributes,
): void {
  if (!announcement.trim().length) {
    return;
  }

  const { _domConverter, _removalTimeouts } =
    this as unknown as RegionViewInternals;

  const message = document.createElement("div");
  if (isUnsafeHTML) {
    _domConverter.setContentOf(message, announcement);
  } else {
    message.innerText = announcement;
  }

  this.element!.querySelector(".ck-aria-live-region-list")!.append(message);

  const timeout = setTimeout(() => {
    _removalTimeouts.delete(timeout);
    message.remove();
  }, ANNOUNCEMENT_LIFETIME);
  _removalTimeouts.add(timeout);
};
