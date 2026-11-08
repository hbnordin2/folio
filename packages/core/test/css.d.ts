// The stylesheet is imported for its side effect; tests need it to measure layout.
declare module '*.css' {}

// A stylesheet's text, for tests that check what it defines.
declare module '*.css?raw' {
  const css: string
  export default css
}
