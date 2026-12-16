// Jest mock for CSS imports. CSS module keys resolve to their local class name.
const cssModule = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === '__esModule') return false
      if (prop === 'default') return cssModule
      if (typeof prop !== 'string') return undefined
      return prop
    },
  }
)

module.exports = cssModule
