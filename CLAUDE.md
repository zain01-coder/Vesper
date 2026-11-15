# VESPER: Restaurant Management System

A full-stack restaurant platform: a customer site (menu, cart, checkout, order tracking, reservations), a kitchen display, and an admin dashboard. Built as a portfolio and client-agency project, so quality and maintainability matter more than speed.

Stack: Django REST Framework backend, React frontend. Roles and business rules are enforced in the backend, never only in the UI.

## Decisions (fill in before starting)

- Frontend language: `[CHOOSE: TypeScript | JavaScript]`. Use one throughout.
- Database: `[CHOOSE: PostgreSQL recommended | SQLite for early dev only]`.
- Auth: `[CHOOSE: SimpleJWT with httpOnly cookies recommended | session auth]`.
- Payments at launch: cash on delivery first, card later via a payment provider.

## Repo layout

```
backend/    Django project (apps: accounts, menu, orders, reservations, payments, core)
frontend/   React app (Vite)
CLAUDE.md
```

Do not restructure these folders without asking.

## Commands

Backend (from `backend/`):
- Create venv: `python -m venv .venv`, activate with `source .venv/bin/activate` (Linux/macOS) or `.venv\Scripts\activate` (Windows)
- Install: `pip install -r requirements.txt`
- Run: `python manage.py runserver`
- Migrate: `python manage.py makemigrations && python manage.py migrate`
- Test: `python manage.py test` (or `pytest` if configured)

Frontend (from `frontend/`):
- Install: `npm install`
- Run: `npm run dev`
- Build: `npm run build` (must pass before any frontend work is called done)
- Lint: `npm run lint`

## Backend rules (non-negotiable)

- **Roles:** customer, kitchen, manager, admin. Enforce with DRF permission classes on every view. Never trust a role sent by the client.
- **Pricing is server-side only.** The client sends item ids and quantities. The server computes subtotal, delivery fee, tax and total from current menu data. Ignore any price the client sends.
- **Order snapshots:** when an order is placed, copy item name, unit price, options and tax rate into the order items. Later menu edits must never change past orders.
- **Money:** use `DecimalField`, never floats. Currency is PKR. Tax rate and delivery fee are settings stored in the database or config, not hard-coded numbers.
- **Order status** is a state machine defined in one place: placed, confirmed, preparing, ready, out_for_delivery or picked_up, completed, cancelled. Reject illegal transitions on the server and record who changed the status and when.
- **Payments:** webhook handlers must be idempotent (the same event delivered twice changes nothing). Verify signatures. Never mark an order paid from the frontend.
- **Reservations:** prevent overlapping bookings for the same table inside a transaction with row locking or a database constraint. Write a concurrency test for this.
- **Kitchen endpoints** return no prices and no customer account details, only what the kitchen needs.
- **Real-time:** start with polling or Server-Sent Events. Do not add WebSockets unless asked.
- Use serializers for validation, paginate list endpoints, return consistent error shapes, and keep business logic in services or model methods, not in views.
- Never commit secrets. Use environment variables and keep `.env` in `.gitignore`.

## Frontend rules

- **For any UI or styling work, use the premium frontend design skill** and follow it, including its screenshot and review steps.
- **Theme:** dark and premium. Near-black base, one signal-yellow accent, hairline borders, tonal surface layers, restrained glass (floating nav only) and glow. Tokens live in `src/styles/tokens.css`. Do not hard-code colours, spacing or fonts outside the tokens. If a page needs a new value, add a token.
- **Fonts:** no Inter, Roboto, Arial, DM Sans, Space Grotesk, Poppins, Playfair Display or other generic AI defaults. Verify the chosen fonts actually load.
- **No decorative icons, no emoji, no fake gradient or SVG food art, no lorem ipsum.** Use clearly labelled photo frames where real food photos will go.
- **Motion tiers:** customer marketing pages may be expressive. Menu, cart, checkout and tracking stay under 300ms. The kitchen display and admin tables get no entrance animation, only short state changes. Honour reduced motion and hover-only devices.
- API calls go through one client module. Components do not call `fetch` directly.
- The server is the source of truth for prices, totals and order status. The UI displays them and never recalculates them.
- Every data view has loading, empty and error states. Every form validates and shows submit, error and success states.
- Accessible by default: semantic HTML, keyboard operable, visible focus, 4.5:1 text contrast, 44px touch targets.
- Check layouts at 390, 768 and 1440 px wide. No horizontal scroll.

## Pages

Customer: Home, Menu, Cart, Checkout, Order tracking, Order history, Auth, Profile. Reservations are a later stretch.
Kitchen: one live board with New, Preparing, Ready columns.
Admin: Dashboard, Orders, Menu, Item editor, Staff and roles, Reports, Settings.

## Working agreements

- Build in small steps: one feature or page at a time, then run the build and tests before moving on.
- Do not rewrite working code only because you would have written it differently.
- Add a dependency only when it clearly removes real complexity, and say why.
- Ask before changing the database schema in a way that drops or renames data, changing auth, or changing the order status flow.
- Use realistic sample data in a clearly named seed or fixtures file. Do not scatter fake data through components.
- Commit one logical change at a time with a clear message.
- If you cannot run or view something (a build, a browser, a test), say so. Never claim you checked it.