import assert from 'node:assert/strict'
import test from 'node:test'

import { decideIntroOnPageLoad } from './introPolicy.js'

function createSessionStorage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  }
}

function loadPage(pathname, storage, { enabled = true, reducedMotion = false } = {}) {
  return decideIntroOnPageLoad({ enabled, pathname, reducedMotion, storage })
}

test('a fresh tab landing on Home plays the intro', () => {
  assert.equal(loadPage('/', createSessionStorage()), true)
})

test('a reload in the same tab does not replay the intro', () => {
  const tab = createSessionStorage()
  assert.equal(loadPage('/', tab), true)
  assert.equal(loadPage('/', tab), false)
})

test('a new tab gets a fresh intro session', () => {
  assert.equal(loadPage('/', createSessionStorage()), true)
  assert.equal(loadPage('/', createSessionStorage()), true)
})

test('landing on Menu first consumes the tab session before Home', () => {
  const tab = createSessionStorage()
  assert.equal(loadPage('/menu', tab), false)
  assert.equal(loadPage('/', tab), false)
})

test('the single environment flag and reduced motion both suppress playback', () => {
  assert.equal(loadPage('/', createSessionStorage(), { enabled: false }), false)
  assert.equal(loadPage('/', createSessionStorage(), { reducedMotion: true }), false)
})

test('blocked storage permits playback once per page load', () => {
  const blockedStorage = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
  }
  assert.equal(loadPage('/', blockedStorage), true)
  assert.equal(loadPage('/', blockedStorage), true)
})
