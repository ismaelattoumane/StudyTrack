import { describe, it, expect } from 'vitest'
import { pickPriority } from '../services/priority'
import type { Chapter, Evaluation, Subject } from '../types'
import type { PlanItem, UpcomingExam } from '../types/planner'

const subject = (id: string, target: number | null = null) => ({ id, name: `M${id}`, targetAverage: target, isArchived: false }) as unknown as Subject
const chapter = (id: string, status: Chapter['status'] = 'in_progress') => ({ id, subjectId: '1', title: `Ch ${id}`, status }) as unknown as Chapter
const ev = (score: number, date: string, id: string): Evaluation => ({ id, subjectId: '1', title: id, score, maxScore: 20, coefficient: 1, type: 'DS', date, chapterId: null, comment: null, createdAt: date, updatedAt: date }) as unknown as Evaluation
const exam = (date: string): UpcomingExam => ({ id: 'x', subjectId: '1', title: 'DS', date, chapterIds: [], notionIds: [] })
const item = (start: string, end: string, status: PlanItem['status'] = 'accepted'): PlanItem => ({ id: 'p', examId: 'x', chapterId: '1', notionIds: [], date: '2026-12-04', start, end, status, recap: false })
const base = { subjects: [subject('1')], evaluations: [], chapters: [], exams: [], planItems: [] }
const TODAY = '2026-12-04'

describe('pickPriority', () => {
  it('met une évaluation de demain en premier', () => {
    const p = pickPriority({ ...base, exams: [exam('2026-12-05')], planItems: [item('18:00', '19:00')] }, TODAY, 600)
    expect(p.kind).toBe('exam')
  })
  it('sinon la prochaine séance du jour', () => {
    const p = pickPriority({ ...base, chapters: [chapter('1')], exams: [exam('2026-12-12')], planItems: [item('18:00', '19:00')] }, TODAY, 600)
    expect(p.kind).toBe('session')
    expect(p.title.includes('18:00')).toBe(true)
  })
  it('ignore une séance déjà passée ou faite', () => {
    const p = pickPriority({ ...base, exams: [exam('2026-12-12')], planItems: [item('08:00', '09:00'), item('18:00', '19:00', 'done')] }, TODAY, 600)
    expect(p.kind).not.toBe('session')
  })
  it('signale une note en baisse', () => {
    const p = pickPriority({ ...base, evaluations: [ev(15, '2026-11-01', 'a'), ev(15, '2026-11-10', 'b'), ev(6, '2026-12-01', 'c')] }, TODAY, 600)
    expect(p.kind).toBe('drop')
  })
  it('propose un chapitre à revoir', () => {
    const p = pickPriority({ ...base, chapters: [chapter('1', 'to_review')] }, TODAY, 600)
    expect(p.kind).toBe('review')
  })
  it('propose l’objectif le plus loin', () => {
    const p = pickPriority({ ...base, subjects: [subject('1', 16)], evaluations: [ev(10, '2026-11-01', 'a')] }, TODAY, 600)
    expect(p.kind).toBe('target')
  })
  it('dit qu’il n’y a rien d’urgent', () => {
    expect(pickPriority(base, TODAY, 600).kind).toBe('free')
  })
})
