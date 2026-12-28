/**
 * Chart parameters. The categorical order was checked with the dataviz
 * palette validator on a white surface. Slot 2 sits just under 3:1, so every
 * multi-series chart ships a legend and a table view.
 */
export const SERIES = {
  1: '#005ca1',
  2: '#d9822b',
  3: '#2f9e8f',
} as const

export const CHART = {
  grid: '#e4e4e1',
  axis: '#c6c7c5',
  tick: '#5f646d',
  cursor: 'rgba(0, 92, 161, 0.07)',
  font: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif",
} as const
