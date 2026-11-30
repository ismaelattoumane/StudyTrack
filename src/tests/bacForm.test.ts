import { describe, it, expect } from 'vitest'
import { profileFromState, stateFromProfile, type BacFormState } from '../utils/bacForm'
import { emptyBacProfile } from '../services/bac'

const empty = (): BacFormState => stateFromProfile(emptyBacProfile())

describe('bacForm', () => {
  it('accepte la virgule décimale et ignore les champs vides', () => {
    const s = empty()
    s.examGrades = { frenchWritten: '14,5', frenchOral: '' }
    const { profile, errors } = profileFromState(s)
    expect(profile.examGrades).toEqual({ frenchWritten: 14.5 })
    expect(errors).toEqual({})
  })
  it('signale les notes hors 0–20 ou non numériques', () => {
    const s = empty()
    s.examGrades = { frenchWritten: '21', maths: 'abc' }
    s.premiereAverages = { lva1: '-1' }
    const { profile, errors } = profileFromState(s)
    expect(profile.examGrades).toEqual({})
    expect(Object.keys(errors).sort()).toEqual(['exam.frenchWritten', 'exam.maths', 'premiere.lva1'])
  })
  it('une note à 0 est conservée', () => {
    const s = empty()
    s.examGrades = { maths: '0' }
    expect(profileFromState(s).profile.examGrades).toEqual({ maths: 0 })
  })
  it('refuse un coefficient nul ou négatif, ignore les lignes inconnues', () => {
    const s = empty()
    s.coefficients = { frenchOral: '0', maths: '3', inconnue: '4' }
    const { profile, errors } = profileFromState(s)
    expect(typeof errors['coef.frenchOral']).toBe('string')
    expect(profile.coefficientOverrides).toEqual({ maths: 3 })
  })
  it('conserve le rattachement des matières et retire les valeurs vides', () => {
    const s = empty()
    s.mapping = { a: 'lva', b: '' }
    expect(profileFromState(s).profile.subjectMapping).toEqual({ a: 'lva' })
  })
  it('aller-retour profil -> formulaire -> profil', () => {
    const p = emptyBacProfile()
    p.examGrades = { frenchWritten: 13.25 }
    p.subjectMapping = { s: 'eps' }
    expect(profileFromState(stateFromProfile(p)).profile).toEqual(p)
  })
})
