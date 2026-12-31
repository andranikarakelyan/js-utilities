/**
 * Creates a deep clone of an object or array, creating a new copy of all nested objects and arrays.
 * Keeps cycles and shared references, including keys and values in maps.
 * Copies own enumerable string and symbol properties. Functions are kept by reference.
 * 
 * @template T - The type of value to clone
 * @param value - The value to clone
 * @returns A deep clone of the input value
 * 
 * @example
 * // Simple object cloning
 * const obj = { a: 1, b: { c: 2 } };
 * const clone = deepClone(obj);
 * clone.b.c = 3;
 * console.log(obj.b.c); // Still 2
 * 
 * @example
 * // Handling arrays and nested structures
 * const arr = [1, { x: [2, 3] }];
 * const cloneArr = deepClone(arr);
 * cloneArr[1].x[0] = 10;
 * console.log(arr[1].x[0]); // Still 2
 * 
 * @example
 * // Handling circular references
 * const circular = { a: 1 };
 * circular.self = circular;
 * const cloneCircular = deepClone(circular);
 * console.log(cloneCircular.self === cloneCircular); // true
 */
export function deepClone<T>(value: T, refs = new WeakMap()): T {
  const pending: object[] = [];

  // Register each clone before following any of its references. Even a Date
  // or RegExp can be used as a map key and elsewhere in the same object.
  function copy(item: unknown): unknown {
    if (item === null || typeof item !== 'object') return item;
    if (refs.has(item)) return refs.get(item);

    let clone: object;
    if (Array.isArray(item)) {
      // Copy only present indices below, preserving gaps and trailing holes.
      clone = new Array(item.length);
    } else if (item instanceof Date) {
      clone = new Date(item.getTime());
    } else if (item instanceof RegExp) {
      const pattern = new RegExp(item.source, item.flags);
      pattern.lastIndex = item.lastIndex;
      clone = pattern;
    } else if (item instanceof Set) {
      clone = new Set();
    } else if (item instanceof Map) {
      clone = new Map();
    } else {
      clone = Object.create(Object.getPrototypeOf(item));
    }

    refs.set(item, clone);
    pending.push(item);
    return clone;
  }

  const result = copy(value);
  // Process one object at a time so nesting depth does not consume the call stack.
  while (pending.length > 0) {
    const source = pending.pop()!;
    const target = refs.get(source);

    if (source instanceof Set) {
      for (const item of source) target.add(copy(item));
    } else if (source instanceof Map) {
      for (const [key, item] of source) target.set(copy(key), copy(item));
    }

    for (const key of Reflect.ownKeys(source)) {
      if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue;
      Object.defineProperty(target, key, {
        value: copy(Reflect.get(source, key)),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }

  return result as T;
}
