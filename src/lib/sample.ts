/** Sample photos (royalty-free, see README → Créditos) so people can try Silueta without their own picture. */
export interface Sample {
  id: string
  label: string
  /** Full-size photo (~1100 px long side). */
  url: string
  /** 240×240 square thumbnail for the hero. */
  thumb: string
}

const base = import.meta.env.BASE_URL

export const SAMPLES: Sample[] = [
  { id: 'retrato', label: 'Retrato', url: `${base}samples/retrato.jpg`, thumb: `${base}samples/retrato-thumb.jpg` },
  { id: 'mascota', label: 'Mascota', url: `${base}samples/mascota.jpg`, thumb: `${base}samples/mascota-thumb.jpg` },
  { id: 'producto', label: 'Producto', url: `${base}samples/producto.jpg`, thumb: `${base}samples/producto-thumb.jpg` },
]
