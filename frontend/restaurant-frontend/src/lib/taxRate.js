export function storedTaxRateToPercent(fraction) {
  return (Number(fraction) * 100).toString()
}

export function taxRatePercentToStored(percentage) {
  return (Number(percentage) / 100).toFixed(4)
}
