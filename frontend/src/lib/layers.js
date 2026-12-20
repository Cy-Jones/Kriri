// Shared stack of open dismissible overlays and modal traps so Escape
// and focus tracking resolve unambiguously across portaled popovers.

const stack = [];
const escapeOwners = new WeakMap();
let listening = false;

function innermostEscapeLayer() {
  for (let index = stack.length - 1; index >= 0; index--) {
    if (stack[index].escape !== false) return stack[index];
  }
  return undefined;
}

function recordEscapeOwner(event) {
  if (event.key === "Escape") escapeOwners.set(event, innermostEscapeLayer());
}

/** Register an open overlay layer; returns cleanup function. */
export function openLayer(layer) {
  if (!listening && typeof document !== "undefined") {
    document.addEventListener("keydown", recordEscapeOwner, true);
    listening = true;
  }
  stack.push(layer);
  return () => {
    const index = stack.indexOf(layer);
    if (index !== -1) stack.splice(index, 1);
  };
}

/** Return true if this layer was innermost when Escape was pressed. */
export function ownsEscape(layer, event) {
  if (event.defaultPrevented) return false;
  const owner = escapeOwners.has(event)
    ? escapeOwners.get(event)
    : innermostEscapeLayer();
  return owner === layer;
}

/** Return true if `target` sits in a layer stacked above `layer`. */
export function inLayerAbove(layer, target) {
  const index = stack.indexOf(layer);
  return stack.slice(index + 1).some((above) => above.contains(target));
}

/** Return true if a focus trap sits on top of `layer`. */
export function trapAbove(layer) {
  const index = stack.indexOf(layer);
  return stack.slice(index + 1).some((above) => above.traps);
}

/** Return true if `target` belongs to any open overlay other than `layer`. */
export function inOtherLayer(layer, target, { traps = true } = {}) {
  return stack.some(
    (other) => other !== layer && (traps || !other.traps) && other.contains(target),
  );
}
