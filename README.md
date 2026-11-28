# maply (pilot name)

Real-estate presentation studio for brokers: plot layouts, facing and Vastu sheets, location maps, live 3D plots and flats, and a shareable client link. Mock data only for now.

## Run it on your computer

You need **Node.js 20.9 or newer** (22 recommended, from https://nodejs.org) and git.

```bash
git clone -b claude/peaceful-edison-7gygz7 https://github.com/Sujithkrys/maply.git
cd maply
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser. Keep the terminal window open while you use the site; closing it stops the site.

Good pages to start with:
- http://localhost:3000 (landing page)
- http://localhost:3000/signup (create a mock account, gets 30 free credits)
- http://localhost:3000/s/k7p2m9 (what a client sees when a broker shares a plot)
- http://localhost:3000/s/q4w8z1 (client link for two flats)

All data is mock and stored in your browser only.

## Layout
- `apps/web`: the Next.js website (landing, sign in, broker app, client link, 3D studio)
- `design`: design tokens and style guide (Okara-inspired)
- `docs`: research, product specs, 3D art direction
