import type React from "react";

type MdEl = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
  [attr: string]: unknown;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "md-filled-button": MdEl;
      "md-outlined-button": MdEl;
      "md-text-button": MdEl;
      "md-filled-tonal-button": MdEl;
      "md-icon-button": MdEl;
      "md-outlined-text-field": MdEl;
      "md-circular-progress": MdEl;
      "md-switch": MdEl;
      "md-chip-set": MdEl;
      "md-filter-chip": MdEl;
      "md-divider": MdEl;
      "md-icon": MdEl;
    }
  }
}
