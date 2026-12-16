export interface Swatch {
  name: string
  color: string
}

export interface GradientPreset {
  name: string
  from: string
  to: string
  angle: number
}

// The palette is the one place where raw colours live: they are user-facing choices,
// not theme colours.
export const SWATCHES: Swatch[] = [
  { name: 'Blanco', color: '#ffffff' },
  { name: 'Crema', color: '#f5efe6' },
  { name: 'Arena', color: '#ffd9a8' },
  { name: 'Coral', color: '#ff8a73' },
  { name: 'Lavanda', color: '#c9b8ff' },
  { name: 'Cielo', color: '#a8d8ff' },
  { name: 'Menta', color: '#b8e6c9' },
  { name: 'Tinta', color: '#1b1a21' },
]

export const GRADIENTS: GradientPreset[] = [
  { name: 'Atardecer', from: '#ffb88c', to: '#ff5e7e', angle: 135 },
  { name: 'Océano', from: '#36d1dc', to: '#5b86e5', angle: 135 },
  { name: 'Lavanda', from: '#e0d4ff', to: '#6d4aff', angle: 160 },
  { name: 'Menta', from: '#d4fc79', to: '#4cc9a0', angle: 135 },
  { name: 'Melocotón', from: '#fff1eb', to: '#ffb199', angle: 160 },
  { name: 'Noche', from: '#4b3b8f', to: '#13111c', angle: 160 },
]

export const RAINBOW =
  'conic-gradient(from 0deg, #ff5d5d, #ffb84d, #f5e960, #5fd68a, #4db8ff, #8b6dff, #ff6fd0, #ff5d5d)'

export const DEFAULT_BLUR = 24
