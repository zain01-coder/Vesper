"""
SAMPLE VALUES ONLY. NOT VESPER'S REAL TAX RATE OR DELIVERY PRICING.

Used by the `seed_settings` management command for development and demos.
The restaurant must confirm the real values and enter them in the admin site
before launch. Amounts are in PKR.
"""

SAMPLE_SETTINGS = {
    'tax_rate': '0.16',  # SAMPLE: 16%
    'delivery_fee': '150.00',  # SAMPLE
    'free_delivery_threshold': '2500.00',  # SAMPLE: free delivery from this subtotal
    'is_accepting_orders': True,
}
