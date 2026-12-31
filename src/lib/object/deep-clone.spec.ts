import { deepClone } from './deep-clone';

describe('deepClone', () => {
  it('should handle primitive values', () => {
    expect(deepClone(42)).toBe(42);
    expect(deepClone('hello')).toBe('hello');
    expect(deepClone(true)).toBe(true);
    expect(deepClone(null)).toBe(null);
    expect(deepClone(undefined)).toBe(undefined);
  });

  it('should clone objects deeply', () => {
    const original = {
      a: 1,
      b: {
        c: 2,
        d: {
          e: 3
        }
      }
    };

    const clone = deepClone(original);

    // Verify structure is the same
    expect(clone).toEqual(original);

    // Verify it's a deep clone
    clone.b.d.e = 4;
    expect(original.b.d.e).toBe(3);
    expect(clone.b.d.e).toBe(4);
  });

  it('should clone arrays deeply', () => {
    const original: any = [1, [2, { a: 3 }], 4];
    const clone = deepClone(original);

    // Verify structure is the same
    expect(clone).toEqual(original);

    // Verify it's a deep clone
    clone[1][1].a = 5;
    expect(original[1][1].a).toBe(3);
    expect(clone[1][1].a).toBe(5);
  });

  it('should handle circular references', () => {
    const original: any = { a: 1 };
    original.self = original;
    original.arr = [original];

    const clone = deepClone(original);

    // Verify structure
    expect(clone.a).toBe(1);
    expect(clone.self).toBe(clone);
    expect(clone.arr[0]).toBe(clone);

    // Verify it's a separate instance
    clone.a = 2;
    expect(original.a).toBe(1);
  });

  it('should clone dates correctly', () => {
    const date = new Date();
    const clone = deepClone(date);

    expect(clone).toEqual(date);
    expect(clone).not.toBe(date);
    expect(clone.getTime()).toBe(date.getTime());
  });

  it('should clone regular expressions correctly', () => {
    const regex = /test/gi;
    const clone = deepClone(regex);

    expect(clone).toEqual(regex);
    expect(clone).not.toBe(regex);
    expect(clone.source).toBe(regex.source);
    expect(clone.flags).toBe(regex.flags);
  });

  it('should clone Set objects correctly', () => {
    const original = new Set([1, { a: 2 }]);
    const clone = deepClone(original);

    expect(clone).toEqual(original);
    expect(clone).not.toBe(original);

    const originalObj = Array.from(original)[1];
    const clonedObj = Array.from(clone)[1];
    expect(clonedObj).toEqual(originalObj);
    expect(clonedObj).not.toBe(originalObj);
  });

  it('should clone Map objects correctly', () => {
    const key = { k: 1 };
    const value = { v: 2 };
    const original = new Map([[key, value]]);
    const clone = deepClone(original);

    expect(clone.size).toBe(original.size);
    
    const [[clonedKey, clonedValue]] = clone.entries();
    expect(clonedKey).toEqual(key);
    expect(clonedKey).not.toBe(key);
    expect(clonedValue).toEqual(value);
    expect(clonedValue).not.toBe(value);
  });

  it('preserves Date and RegExp identities across properties, map keys and set entries', () => {
    const date = new Date('2025-01-01');
    const pattern = /item/g;
    const source = {
      date,
      pattern,
      byDate: new Map([[date, pattern]]),
      patterns: new Set([pattern]),
      entries: [date, pattern],
    };

    const clone = deepClone(source);
    expect(clone.byDate.get(clone.date)).toBe(clone.pattern);
    expect(clone.patterns.has(clone.pattern)).toBe(true);
    expect(clone.entries[0]).toBe(clone.date);
    expect(clone.entries[1]).toBe(clone.pattern);
    clone.date.setUTCFullYear(2027);
    expect(date.getUTCFullYear()).toBe(2025);
  });

  it('copies the position of a stateful regular expression without sharing it', () => {
    const pattern = /abc/g;
    pattern.exec('abc abc');
    const clone = deepClone(pattern);
    expect(clone.exec('abc abc')?.index).toBe(4);
    expect(pattern.lastIndex).toBe(3);
  });

  it('preserves holes, explicit undefined, trailing length and references on arrays', () => {
    const values = new Array<unknown>(10);
    values[2] = undefined;
    values[5] = values;
    const source = Object.assign(values, { label: { value: 'a' } });
    const clone = deepClone(source);

    expect(clone).toHaveLength(10);
    expect(Object.keys(clone)).toEqual(['2', '5', 'label']);
    expect(clone[2]).toBeUndefined();
    expect(clone[5]).toBe(clone);
    expect(clone.label).toEqual(source.label);
    expect(clone.label).not.toBe(source.label);
  });

  it('clones wide arrays without passing every element as a function argument', () => {
    const entry = { count: 2 };
    const source = Array(250_000).fill(entry);
    const clone = deepClone(source);
    expect(clone.length).toBe(source.length);
    expect(clone[0]).not.toBe(entry);
    expect(clone[clone.length - 1]).toBe(clone[0]);
  });

  it('preserves cycles through enumerable properties on built-in objects', () => {
    const owner = new Map();
    const day = Object.assign(new Date(0), { owner });
    owner.set(day, owner);
    const clone = deepClone(day);
    expect(clone.owner).not.toBe(owner);
    expect(clone.owner.get(clone)).toBe(clone.owner);
  });

  it('keeps distinct keys with equal timestamps distinct in a map and set cycle', () => {
    const first = new Date(0);
    const second = new Date(0);
    const group = new Set<unknown>();
    const index = new Map([[first, group], [second, group]]);
    group.add(index);
    group.add(second);

    const clone = deepClone({ first, second, index, group });
    expect([...clone.index.keys()]).toEqual([clone.first, clone.second]);
    expect(clone.first).not.toBe(clone.second);
    expect(clone.index.get(clone.first)).toBe(clone.group);
    expect(clone.index.get(clone.second)).toBe(clone.group);
    expect(clone.group.has(clone.index)).toBe(true);
    expect(clone.group.has(clone.second)).toBe(true);
  });

  it('keeps the prototype while copying only own enumerable values', () => {
    const key = Symbol('key');
    const value = { amount: 1 };
    const proto = { inherited: 1 };
    const source = Object.create(proto, {
      item: { enumerable: true, get: () => value },
      [key]: { enumerable: true, value },
      hidden: { value: 2 },
    });
    const clone = deepClone(source);

    expect(Object.getPrototypeOf(clone)).toBe(proto);
    expect(Reflect.ownKeys(clone)).toEqual(['item', key]);
    expect(clone[key]).toBe(clone.item);
    expect(clone.item).not.toBe(value);
    expect(Object.getOwnPropertyDescriptor(clone, 'item')?.get).toBeUndefined();
  });

  it('keeps null-prototype dictionaries, enumerable symbols and callable values', () => {
    const key = Symbol('key');
    const fn = () => 42;
    const source = Object.assign(Object.create(null), { [key]: { fn } });
    source.self = source;
    const clone = deepClone(source);
    expect(clone).not.toBe(source);
    expect(Object.getPrototypeOf(clone)).toBeNull();
    expect(clone.self).toBe(clone);
    expect(clone[key]).not.toBe(source[key]);
    expect(clone[key].fn).toBe(fn);
    expect(clone[key].fn()).toBe(42);
  });

  it('respects existing entries in a caller-provided reference map', () => {
    const key = new Date(0);
    const replacement = new Date(100);
    const refs = new WeakMap([[key, replacement]]);
    const clone = deepClone({ key, list: [key] }, refs);
    expect(clone.key).toBe(replacement);
    expect(clone.list[0]).toBe(replacement);
  });

  it('closes a long cycle without exhausting the call stack', () => {
    type Link = { next?: Link };
    const root: Link = {};
    let current = root;
    for (let i = 0; i < 20000; i++) {
      current = current.next = {};
    }
    current.next = root;

    const clone = deepClone(root);
    let tail = clone;
    for (let i = 0; i < 20000; i++) {
      tail = tail.next!;
    }
    expect(tail).not.toBe(current);
    expect(tail.next).toBe(clone);
  });
});
