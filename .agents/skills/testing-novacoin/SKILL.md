---
name: testing-novacoin
description: Test the NovaCoin crypto tap game end-to-end. Use when verifying UI, game mechanics, or LocalStorage persistence changes.
---

# Testing NovaCoin Tap Game

## Overview
Pure HTML/CSS/JS client-side tap game. No backend, no build step, no credentials needed.

## How to Run
Open `file:///path/to/repo/index.html` in Chrome. No server required.

## Key Test Flows

### 1. Loading Screen
- On page load, a loading screen with "NOVACOIN" title and animated progress bar appears
- After ~2 seconds it transitions to the main app

### 2. Daily Reward
- Auto-opens on first load (or if not claimed today)
- Day 1 = 500 NOVA, Day 2 = 1000, etc.
- After claiming, re-opening modal shows "Already Claimed Today"

### 3. Tap Mechanics
- Click the central gold coin to earn coins
- Each tap: coins += tapPower * comboMultiplier, energy -= 1
- Floating "+N" text rises from coin on each tap
- Rapid taps within 1500ms build combo: 5→x2, 10→x3, 20→x4, 50→x5, 100→x6
- "x3 COMBO!" flash appears at threshold crossings

### 4. Energy System
- Starts at 1000/1000, depletes 1 per tap
- Refills 1/second automatically
- "Full in Xm Ys" timer shows when not full
- At 0 energy, tapping shows "No Energy" notification

### 5. Upgrades
- Bottom nav → Upgrade tab
- Three categories: Tap Power, Mining, Energy
- Iron Fingers (100 NOVA at level 0) is the cheapest first upgrade
- After purchase, tap power increases (verify on Home screen)
- Cost escalates with each level (costMult ~1.8x)
- Some upgrades are level-locked (e.g., Steel Hands requires Level 3)

### 6. Spin Wheel
- Quick button "Spin" on home screen opens Lucky Spin modal
- Canvas-rendered wheel with 8 prize segments
- Free spin once per day; after use shows "Come back tomorrow"
- Wheel animates ~4 seconds before stopping

### 7. Tasks & Missions
- Bottom nav → Tasks tab
- Daily/Social/Special filter tabs
- Tasks show "Go" (incomplete), "Claim" (ready), or "Done" (claimed)
- Claiming awards NOVA and shows notification

### 8. Leaderboard
- Bottom nav → Ranks tab
- Top 3 podium + #4-#10 list with fake player data
- "Your Rank" shown at bottom

### 9. Stats & Achievements
- Bottom nav → Stats tab
- Shows Total Taps, Total Earned, Best Combo, Play Time
- 12 achievement badges in 3x4 grid (unlocked ones highlighted)

### 10. Wallet & Profile
- Click settings gear icon (top right) to open
- Shows NOVA balance with USD equivalent ($0.00042/NOVA)
- Token info: NovaCoin (NOVA), TON Blockchain, 10B supply
- Settings toggles: Sound, Vibration, Notifications
- Reset Progress button

### 11. LocalStorage Persistence
- All state saved to `localStorage.novacoin_state`
- Reload page (F5) → coins, level, upgrades, daily claim status preserved
- Daily reward modal should NOT re-open if already claimed today

## Navigation Map
- **Bottom nav buttons**: Home, Upgrade, Tasks, Ranks, Stats
- **Quick buttons** (home screen): Daily, Spin, Tasks, Invite
- **Settings gear** (top right): Opens Wallet & Profile section
- **Avatar click** (top left): Also opens Profile

## Tips
- Clear `localStorage.removeItem('novacoin_state')` in console to reset all progress for a clean test
- The app uses Web Audio API for sounds — might not play without user interaction first
- Vibration API only works on mobile or with device emulation
- Fake online player count updates every ~8 seconds with random values
- Offline mining earnings are calculated on load (capped at 3 hours)

## Devin Secrets Needed
None — this is a pure client-side app with no external dependencies.
