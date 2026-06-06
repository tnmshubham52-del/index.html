# Astra · Weather

A premium, real-time weather dashboard with a space-inspired dark theme — built with
pure HTML, CSS, and JavaScript. No build step, no API key.

![Astra Weather](https://img.shields.io/badge/stack-HTML%20%C2%B7%20CSS%20%C2%B7%20JS-4ea8ff)

## Highlights

- **Live data** via the free [Open-Meteo](https://open-meteo.com/) API (forecast, air quality, geocoding)
- **Glassmorphism** cards with neon glow, aurora blobs, and an animated starfield
- **Dynamic background** that tints to match the current weather condition
- **Geolocation** support + city search with auto-suggestions
- **Light / Dark** theme toggle and **°C / °F** unit toggle (persisted)
- **Fully responsive** — desktop, tablet, and mobile

## Features

**Hero** — large live temperature, animated weather icon, condition, city, real-time date/time, and a next-6-hours strip.

**Conditions cards** — sunrise/sunset with a sun-arc, humidity, wind speed + direction (compass), visibility, UV index, US AQI, feels-like, pressure, and chance of rain.

**Interactive** — a 24-hour timeline slider, a 7-day forecast, a temperature line graph and rain-probability chart (Chart.js), an interactive map (Leaflet + OpenStreetMap), a moon-phase card, and a golden-hour / blue-hour tracker.

**Animations** — floating particles, smooth card hover, animated weather icons, rain/snow overlays, and a flash transition on live refresh (every 5 minutes).

## Tech

Pure HTML5 / CSS3 / vanilla JS (ES6+). External libraries loaded from CDN:
[Chart.js](https://www.chartjs.org/) and [Leaflet](https://leafletjs.com/).

## Run

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Geolocation requires `https://` or `localhost`. Without it, the dashboard defaults to New Delhi.

## Data

All weather, air-quality, and geocoding data is provided by Open-Meteo. Map tiles © OpenStreetMap contributors.
