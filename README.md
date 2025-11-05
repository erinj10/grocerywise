# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## PayPal integration (server + client)

This project includes a minimal PayPal integration (server-side order creation & capture).

Environment variables (add to your `.env` in the `server/` folder):

- `PAYPAL_CLIENT_ID` - your PayPal REST client id (Sandbox or Live)
- `PAYPAL_SECRET` - your PayPal REST client secret
- `CLIENT_URL` - (optional) allowed client origin for CORS

Client-side Vite env (optional, for SDK load):

- `VITE_APP_PAYPAL_CLIENT_ID` - the client id used to load the PayPal JS SDK in the browser (you can reuse the same id)

Endpoints added:

- POST `/api/paypal/create-order` — server creates a PayPal order and returns `{ id }`
- POST `/api/paypal/capture-order` — server captures an order by id and returns capture result

Notes:
- The server uses `@paypal/checkout-server-sdk`. Make sure your `server/.env` contains the credentials and restart the server.
- This is a minimal implementation meant for sandbox/testing. For production you should verify amounts and order contents server-side and create orders from authoritative cart state to avoid tampering.
