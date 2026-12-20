import assert from 'node:assert/strict'
import test from 'node:test'

import { decideIntroOnPageLoad } from './introPolicy.js'

function loadPage(pathname, { navigationType = 'navigate', enabled = true, reducedMotion = false } = {}) {
  return decideIntroOnPageLoad({ enabled, pathname, reducedMotion, navigationType })
}

test('typing the Home URL plays the intro', () => {
  assert.equal(loadPage('/'), true)
})

test('typing the Home URL again in the same tab plays it again', () => {
  assert.equal(loadPage('/'), true)
  assert.equal(loadPage('/'), true)
})

test('a reload does not replay the intro', () => {
  assert.equal(loadPage('/', { navigationType: 'reload' }), false)
})

test('back and forward navigation does not replay the intro', () => {
  assert.equal(loadPage('/', { navigationType: 'back_forward' }), false)
})

test('landing on another route never plays it', () => {
  assert.equal(loadPage('/menu'), false)
})

test('an unknown navigation type is treated as a fresh visit', () => {
  assert.equal(loadPage('/', { navigationType: undefined }), true)
})

test('the single environment flag and reduced motion both suppress playback', () => {
  assert.equal(loadPage('/', { enabled: false }), false)
  assert.equal(loadPage('/', { reducedMotion: true }), false)
})
