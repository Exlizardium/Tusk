# Tusk.Web

The React frontend of Tusk (TypeScript, Vite, MUI). For setup and running the whole app, see the [main README](../README.md).

| Command | What it does |
|---|---|
| `npm ci` | Install the packages |
| `npm run dev` | Start the development server on `http://localhost:5173` |
| `npm test` | Run the tests once |
| `npm run lint` | Check the code style |
| `npm run build` | Build for production into `dist` (needs `VITE_API_URL`) |

`VITE_API_URL` is the address of the API, built into the app. Use `/` when the app and the API share one address, as in the Docker image.
