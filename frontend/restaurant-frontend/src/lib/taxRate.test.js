import assert from 'node:assert/strict'
import test from 'node:test'

import { storedTaxRateToPercent, taxRatePercentToStored } from './taxRate.js'

test('tax rate UI percentages convert to and from the stored fraction', () => {
  assert.equal(storedTaxRateToPercent('0.1600'), '16')
  assert.equal(taxRatePercentToStored('16'), '0.1600')
})
