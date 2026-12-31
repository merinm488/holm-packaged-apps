// Build prototype-free lookup tables for Carbon's static option lists.
module.exports = (entries, key = 'id') => Object.setPrototypeOf(Object.fromEntries(
  entries.filter(entry => entry[key] != null).map(entry => [entry[key], entry])
), null)
