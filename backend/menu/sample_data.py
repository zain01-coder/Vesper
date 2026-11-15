"""
SAMPLE DATA ONLY. NOT THE REAL VESPER MENU.

Placeholder categories, dishes, descriptions and prices used by the
`seed_menu` management command for development and demos. Replace with the
restaurant's real menu before launch. Prices are in PKR.
"""

SAMPLE_CATEGORIES = [
    # (slug, name, description, display_order)
    ('karahi', 'Karahi', 'Cooked to order in the wok it is served in.', 1),
    ('grill', 'Grill', 'Over charcoal, off the skewer.', 2),
    ('burgers', 'Burgers', 'Smashed on the flat-top, soft potato buns.', 3),
    ('sides', 'Sides', 'For the middle of the table.', 4),
    ('drinks', 'Drinks', 'Cold, fresh, made to order.', 5),
    ('desserts', 'Desserts', 'Something sweet to finish.', 6),
]

SAMPLE_ITEMS = [
    # (category_slug, name, description, price, is_available, display_order, tags)
    (
        'karahi',
        'Chicken Karahi',
        'Bone-in chicken, tomato, green chilli, ginger and black pepper, finished in butter.',
        '1650.00',
        True,
        1,
        ['spicy', 'contains_dairy'],
    ),
    (
        'grill',
        'Seekh Kebab Platter',
        'Four hand-pressed beef seekh kebabs with naan, raita and pickled onion.',
        '1450.00',
        True,
        1,
        ['spicy', 'contains_dairy'],
    ),
    (
        'grill',
        'Malai Boti',
        'Chicken thigh in cream, cardamom and white pepper, charred on the skewer.',
        '1350.00',
        False,
        2,
        ['contains_dairy', 'contains_nuts'],
    ),
    (
        'burgers',
        'Double Smash Burger',
        'Two smashed beef patties, cheddar, burnt onion and house sauce.',
        '1150.00',
        True,
        1,
        ['contains_dairy'],
    ),
    (
        'burgers',
        'Chapli Burger',
        'A Peshawari chapli kebab patty with tomato, green chutney and raw onion.',
        '950.00',
        True,
        2,
        ['spicy'],
    ),
    (
        'sides',
        'Masala Fries',
        'Skin-on fries tossed in chaat masala, chilli and lemon.',
        '450.00',
        True,
        1,
        ['vegan', 'spicy'],
    ),
    (
        'drinks',
        'Mint Lemonade',
        'Fresh mint, lemon and crushed ice.',
        '350.00',
        True,
        1,
        ['vegan', 'gluten_free'],
    ),
    (
        'desserts',
        'Kheer',
        'Slow-cooked rice pudding with cardamom and pistachio, served chilled.',
        '420.00',
        True,
        1,
        ['vegetarian', 'contains_dairy', 'contains_nuts', 'gluten_free'],
    ),
]
