/** Scrolls everything around `element` to the top, up to the window. */
export const scrollToTop = (element: Element | null) => {
  for (let node = element; node; node = node.parentElement) node.scrollTop = 0;
};
