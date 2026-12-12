import { describe, expect, it } from 'vitest'
import { decodeJwt, isExpired } from './utils/jwt'
import { spineColors } from './utils/spine'
import { accessFor } from './access'
import { daysUntil, plural } from './utils/dates'

const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '')

describe('jwt', () => {
  it('читает payload с кириллицей и ролями', () => {
    const token = `x.${b64({ sub: 'анна', roles: ['READER'], exp: 2_000_000_000 })}.sig`
    expect(decodeJwt(token)).toMatchObject({ sub: 'анна', roles: ['READER'] })
  })
  it('мусор — null, срок — с запасом', () => {
    expect(decodeJwt('abc')).toBeNull()
    expect(isExpired({ exp: 100 }, 200_000)).toBe(true)
    expect(isExpired({ exp: 1000 }, 0)).toBe(false)
  })
})

describe('spine', () => {
  it('один ISBN — один цвет', () => {
    expect(spineColors('9785446109149')).toEqual(spineColors('9785446109149'))
  })
})

describe('accessFor', () => {
  const auth = (roles, ok = true) => ({ isAuthenticated: ok, hasAnyRole: (r) => r.some((x) => roles.includes(x)) })
  const route = (meta) => ({ meta, fullPath: '/loans' })
  it('аноним на защищённой странице — на вход с возвратом', () => {
    expect(accessFor(route({ roles: ['LIBRARIAN'] }), auth([], false))).toEqual({ name: 'login', query: { redirect: '/loans' } })
  })
  it('читатель на странице персонала — 403', () => {
    expect(accessFor(route({ roles: ['LIBRARIAN', 'ADMIN'] }), auth(['READER']))).toEqual({ name: 'forbidden' })
  })
  it('библиотекарь проходит, публичная страница открыта всем', () => {
    expect(accessFor(route({ roles: ['LIBRARIAN', 'ADMIN'] }), auth(['LIBRARIAN']))).toBe(true)
    expect(accessFor(route({}), auth([], false))).toBe(true)
  })
})

describe('dates', () => {
  it('дни до срока и склонения', () => {
    expect(daysUntil('2026-12-14', new Date(2026, 11, 12))).toBe(2)
    expect(daysUntil('2026-12-10', new Date(2026, 11, 12))).toBe(-2)
    expect([plural(1, 'день', 'дня', 'дней'), plural(3, 'день', 'дня', 'дней'), plural(11, 'день', 'дня', 'дней')]).toEqual(['день', 'дня', 'дней'])
  })
})
