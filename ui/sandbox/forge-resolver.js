// Stand-in for @forge/resolver: collects the resolver functions so the sandbox bridge can call them directly.
export default class Resolver {
  constructor() {
    this.fns = {};
  }
  define(name, fn) {
    this.fns[name] = fn;
  }
  getDefinitions() {
    return this.fns;
  }
}
