// React 19.3 ships <ViewTransition> as a stable export, but @types/react 19.1 only declares it as
// `unstable_ViewTransition` in its experimental entry. Drop this once @types/react catches up.
/// <reference types="react/experimental" />

import type { ExoticComponent, ViewTransitionProps } from "react";

declare module "react" {
  export const ViewTransition: ExoticComponent<ViewTransitionProps>;
}
