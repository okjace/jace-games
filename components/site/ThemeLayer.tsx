"use client";

import { useEffect } from "react";
import { loadPrefs } from "./ThemeContext";

/**
 * Jace Live is calm and classic: no falling stuff, no seasonal scenery and no
 * background music. This just loads ur theme settings from ur account (when
 * signed in), once per page load.
 */
export function ThemeLayer() {
  useEffect(() => {
    void loadPrefs();
  }, []);
  return null;
}
