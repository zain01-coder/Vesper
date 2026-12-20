/*
 * PLACEHOLDER COPY. NOT FINAL WORDING.
 *
 * Every customer-facing sentence on the Home and Menu pages, the footer and the
 * intro lives here so the restaurant can replace it in one place. Nothing in
 * this file has been approved by VESPER. Opening hours and the address are
 * invented stand-ins and must be replaced with real details before launch.
 */

export const BRAND = {
  name: 'VESPER',
  tagline: 'A different taste of Lahore',
}

export const HOME_COPY = {
  hero: {
    eyebrow: 'Lahore, after dark',
    // One entry per line: each line rises from under its own mask.
    headlineLines: ['Dinner starts', 'when the', 'light goes.'],
    serviceLabel: 'Tonight',
    body: 'Karahi straight off the flame and burgers straight off the flat-top, served late.',
    primaryAction: 'Order',
    secondaryAction: 'See the menu',
    hours: 'Open daily, 6 pm to 1 am',
    address: 'Gulberg, Lahore',
  },
  highlights: {
    eyebrow: 'From the menu',
    heading: 'On the pass tonight',
    body: 'A few plates the kitchen is sending out right now. The full menu has the rest.',
    action: 'See the full menu',
    empty: 'The menu is being written. Check back shortly.',
  },
  reservations: {
    eyebrow: 'Reservations',
    status: 'Book online',
    heading: 'Hold a table for the evening.',
    body: 'Choose your party size and a time. We’ll check live availability and assign a table that fits.',
    action: 'Book a table',
  },
}

export const AUTH_COPY = {
  login: {
    eyebrow: 'Welcome back',
    title: 'Log in',
    intro: 'Pick up where you left off.',
    introReturnTo: 'Log in to continue to the page you were opening.',
    visualLine: 'The kitchen kept your place.',
    // Stand-in photo (Pexels, see docs/auth-photo-credits.md) until VESPER's own.
    photo: { src: '/images/auth/login-kitchen.jpg', width: 1120, height: 1400, position: '45% 30%' },
    submit: 'Log in',
    submitting: 'Logging in',
    switchPrompt: 'New to VESPER?',
    switchAction: 'Create an account',
  },
  register: {
    eyebrow: 'Join us',
    title: 'Create an account',
    intro: 'Order faster and keep track of every plate.',
    visualLine: 'Pull up a chair.',
    photo: { src: '/images/auth/register-table.jpg', width: 854, height: 1067, position: '50% 40%' },
    submit: 'Create account',
    submitting: 'Creating your account',
    switchPrompt: 'Already have an account?',
    switchAction: 'Log in',
  },
  forgotPassword: {
    eyebrow: 'Account access',
    title: 'Reset your password',
    intro: 'Enter the email address on your account and we’ll send a reset link if it matches.',
    visualLine: 'A fresh start, when you need one.',
  },
  resetPassword: {
    eyebrow: 'Account access',
    title: 'Choose a new password',
    intro: 'Set a new password for your VESPER account.',
    visualLine: 'Your place is still here.',
  },
  account: {
    eyebrow: 'Your account',
    title: 'Account',
    greeting: 'Welcome back',
    lead: 'Your details, your orders and your tables, kept in one place.',
    detailsTitle: 'Your details',
    shortcutsTitle: 'Your evenings',
    note: 'Editing your details, password and saved addresses is coming soon.',
    shortcuts: [
      { to: '/orders', title: 'Orders', text: 'Track tonight’s order or look back at past ones.' },
      { to: '/reservations', title: 'Reservations', text: 'See the tables you have booked.' },
      { to: '/reservations/new', title: 'Book a table', text: 'Choose a date, a time and your party size.' },
      { to: '/menu', title: 'The menu', text: 'Karahi, grill and everything in between.' },
    ],
  },
}

/** Labels for the order types the server accepts. */
export const ORDER_TYPE_OPTIONS = [
  { value: 'delivery', label: 'Delivery' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'dine_in', label: 'Dine in' },
]

export const CART_COPY = {
  heading: 'Your cart',
  emptyTitle: 'Nothing here yet.',
  emptyBody: 'Add a few plates from the menu and they will wait for you here.',
  emptyAction: 'See the menu',
  addMore: 'Add more from the menu',
  checkout: 'Go to checkout',
  payment: 'You pay in cash when the order arrives or is collected.',
  unavailable: 'Sold out tonight. Remove it to continue.',
  missing: 'This dish is no longer on the menu. Remove it to continue.',
  missingName: 'Dish no longer available',
  loadingName: 'Loading dish',
  closed: 'The kitchen is not taking orders right now.',
  fixFirst: 'Remove the sold-out dishes to continue.',
  noTotals: 'Totals are not available right now.',
}

export const CHECKOUT_COPY = {
  heading: 'Checkout',
  noAddresses: 'You have no saved addresses yet. Add one to have this order delivered.',
  addressRequired: 'Choose or add a delivery address.',
  paymentTitle: 'Cash on delivery',
  paymentDelivery: 'Pay the rider in cash when your order arrives.',
  paymentCollect: 'Pay in cash at the counter.',
  paymentLater: 'Card payments are coming later.',
  submit: 'Place order',
  submitting: 'Placing your order',
  back: 'Back to cart',
  closed: 'The kitchen is not taking orders right now.',
  fixFirst: 'Some dishes are sold out. Go back to your cart to remove them.',
}

/*
 * PLACEHOLDER CONTACT DETAILS. The phone number is invented and does not
 * connect to anyone. Replace it with the restaurant's real order line.
 */
export const CONTACT = {
  phoneDisplay: '+92 42 0000 0000',
  phoneHref: 'tel:+92420000000',
}

export const ORDER_COPY = {
  placedTitle: 'Order placed.',
  placedBody: 'The kitchen has it. You pay in cash, so there is nothing more to do here.',
  notFound: 'We could not find this order.',
  // One line under the status heading. Keyed by the status values the server sends;
  // an unknown status simply shows no line.
  statusLines: {
    placed: 'Waiting for the kitchen to confirm.',
    confirmed: 'Confirmed. The kitchen will start shortly.',
    preparing: 'Your food is being cooked.',
    ready: 'Ready and waiting at the pass.',
    out_for_delivery: 'The rider is on the way to you.',
    delivered: 'Delivered. Enjoy your meal.',
    completed: 'All done. Thank you for ordering.',
    cancelled: 'This order was cancelled. Nothing is owed.',
  },
  // The state of a timeline step, in words, so colour is never the only signal.
  stepStates: { done: 'Done', current: 'Now', upcoming: 'To come' },
  timelineHeading: 'Progress',
  live: 'This page updates by itself every few seconds.',
  livePaused: 'We could not check for updates just now. Trying again shortly.',
  finished: 'This order is finished. Nothing more will change here.',
  allOrders: 'All orders',
  helpAction: 'Get help',
  helpTitle: 'Help with this order',
  helpBody: 'Call the restaurant and give them your order number.',
  cancelAction: 'Cancel order',
  cancelTitle: 'Cancel this order?',
  cancelBody: 'The kitchen will not make it. This cannot be undone.',
  cancelConfirm: 'Yes, cancel it',
  cancelling: 'Cancelling',
  cancelKeep: 'Keep my order',
  cancelTooLate: 'The kitchen has already accepted this order, so it can no longer be cancelled here. Call the restaurant for help.',
  cancelUnavailable: 'Once the kitchen confirms an order it can only be cancelled by phone.',
  collectTitle: 'Collect from',
  dineInTitle: 'Dine in at',
  deliveryTitle: 'Delivering to',
}

export const ORDERS_COPY = {
  heading: 'Your orders',
  emptyTitle: 'No orders yet.',
  emptyBody: 'When you place an order it will be listed here, with its progress.',
  emptyAction: 'See the menu',
  active: 'In progress',
  pastPage: 'There are no orders on this page.',
  firstPage: 'Back to the first page',
}

export const MENU_COPY = {
  heading: 'Menu',
  body: 'Everything is cooked to order. Prices are in Pakistani rupees.',
  soldOut: 'Sold out tonight',
  empty: 'The menu is being written. Check back shortly.',
  emptyCategory: 'Nothing in this section tonight.',
}

export const FOOTER_COPY = {
  line: 'An evening kitchen in Lahore.',
  eyebrow: 'Until the last table',
  invitation: 'Book a table for the evening, or have the kitchen come to you.',
  hoursLabel: 'Hours',
  hours: 'Open daily, 6 pm to 1 am',
  addressLabel: 'Find us',
  address: 'Gulberg, Lahore',
}
