const NON_MOBILE_PLATFORMS = ["macos", "tdesktop", "weba", "web", "webk"];

export const isPhone = (platform: string) =>
  !NON_MOBILE_PLATFORMS.includes(platform);

/**
 * Whether a link leads to the group page. Snapshots and repeating expenses
 * have their own pages. Old links are not read here, they just open without
 * the outline.
 */
export const opensGroup = (startParam: string | null | undefined) =>
  /^v1_g_-[^_]+(_(e|p|st)_[^_]+)?$/.test(startParam ?? "");
