# Solène — Resort 2027 Runway Lookbook

An interactive 3D diagonal runway lookbook experience built with **Semantic HTML5**, **Modern CSS3**, and **GSAP 3.12+**.

**Live Demo:** [https://smshaown.github.io/solene-runway/](https://smshaown.github.io/solene-runway/)

## Features
- **3D Diagonal Runway Carousel**: 5-look circular depth rail with floor reflections, ambient spotlight pool, grain overlay, and camera zoom-past transitions.
- **Interactive Garment Hotspots**: Hover or focus garment pins on the active model to highlight the corresponding frosted-glass piece card.
- **Piece Cards & Bag Drawer**: Per-piece size selector (including sold-out states), individual `+` add-to-bag, `Add the look` CTA, and slide-over Bag drawer.
- **GSAP Choreography**: `power4.inOut` runway glide, background model hover unblur, staggered card reveals, and `prefers-reduced-motion` support.

## Run Locally
```bash
python -m http.server 8766
```
Then open `http://localhost:8766`.
