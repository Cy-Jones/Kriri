/** Point a callback or object ref at `value`. */
export function assignRef(ref, value) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Combine multiple callback/object refs into a single callback ref. */
export function mergeRefs(...refs) {
  return (node) => {
    for (const ref of refs) assignRef(ref, node);
  };
}
