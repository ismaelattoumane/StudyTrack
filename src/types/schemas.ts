import { z } from 'zod'

export const matiereSchema = z.object({
  nom: z.string().min(1, 'Le nom est requis').max(100),
  couleur: z.string().optional(),
})

export const noteSchema = z.object({
  matiereId: z.string().min(1, 'La matière est requise'),
  valeur: z
    .number()
    .min(0, 'La note doit être comprise entre 0 et 20')
    .max(20, 'La note doit être comprise entre 0 et 20'),
  coefficient: z.number().min(0.1, 'Le coefficient doit être positif').max(10),
  date: z.string().min(1, 'La date est requise'),
})

export type MatiereInput = z.infer<typeof matiereSchema>
export type NoteInput = z.infer<typeof noteSchema>
