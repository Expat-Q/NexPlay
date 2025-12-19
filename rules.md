When a user creates a squad and publishes it to the leaderboard, **arcade gameplay becomes a core ranking factor**, not just votes or squad strength alone.

Ranking should be determined by a **combination of**:

* Squad/team strength
* Community votes
* Performance in arcade games

## **Primary User Flow**

1. **User creates a squad**
2. **User publishes the squad to the leaderboard**
3. **User plays an arcade game based on the selected sport**

   * Example: football → penalty shootout arcade
4. **Leaderboard ranking updates based on**:

   * Team strength
   * Votes received
   * Points earned from arcade gameplay

## **1v1 Arcade Battle Logic (Penalty Duel)**

### **Challenge Flow**

* User A challenges User B to a **football penalty arcade duel**
* User A:

  * Creates a challenge
  * Enters their username
  * Enters opponent’s username (User B)
  * Selects the sport {football'basketball or tenis}
* System generates a **unique invite link** for User B



Gameplay Rules**

* Both users play the same arcade game
* Each user plays:

  * **5–10 rounds** (penalty attempts)
* Scores are submitted to the system
* **Highest score wins the duel**



## **Arcade Game Direction**

* Arcade games should feel **more realistic**
* Preference for:

  * **3D-style gameplay**
  * Sports-focused realism (football first, others later)
* Still arcade-like, but visually and mechanically closer to real sports actions

Got it.
You want **everything I explained turned into a single, clean, high-quality prompt** that you can reuse (for AI, design, or internal spec).

Below is a **production-ready prompt** you can copy and use anywhere.

---

## 🎮 ARCADE GAME DESIGN PROMPT (FOOTBALL · BASKETBALL · TENNIS)

**Role:**
You are a senior game designer and frontend engineer building a **mobile-first arcade sports experience** using **TypeScript (React / Three.js)** for a Web3 mini-app.

The goal is to create a **skill-based arcade**, not a full simulator, that *feels realistic* through **camera movement, UI feedback, timing mechanics, and audio cues**.

---

### 🎯 CORE DESIGN PRINCIPLES

* Realism comes from **camera work, UI polish, animation timing, and sound**, not physics simulation.
* Gameplay must be **fast, intuitive, and skill-expressive**.
* Everything must be achievable using **web technologies only**.
* Mobile-first UX is mandatory.

---

### 🔁 UNIVERSAL GAME LOOP

1. Cinematic camera intro (short, immersive)
2. Countdown / ready state
3. Aim phase (user input)
4. Power or timing phase
5. Shot / action execution
6. Result animation (success or failure)
7. Score update
8. Repeat for fixed rounds
9. Submit final score

All actions must be **timing-window based**, not random.

---

### 🧠 CORE MECHANIC SYSTEM

* Use **timing accuracy** as the main skill factor.
* Each action produces:

  * Accuracy (0–1)
  * Timing precision (0–1)
  * Pressure multiplier (difficulty scaling)
* Final result is a multiplier of these values.

---

## ⚽ FOOTBALL — PENALTY ARCADE

**Gameplay**

* 5 penalty shots per match
* Player controls:

  * Shot direction (left / center / right)
  * Power via tap timing

**Goalkeeper AI**

* Reaction is probability-based, influenced by:

  * Difficulty
  * User accuracy
  * Shot placement
* No physics simulation, only animation branching

**Camera**

* Stadium intro pan
* Slight camera shake on kick
* Short ball-follow
* Goal-angle cut on impact

**UI**

* Power arc meter
* Shot direction indicator
* Goal highlight glow
* Crowd reaction flash

---

## 🏀 BASKETBALL — SHOOTING ARCADE

**Gameplay**

* Fixed shooting spots
* Timing-based shot release

**Shot Logic**

* Simple parabolic animation path
* Perfect timing triggers “swish” animation

**Camera**

* Over-shoulder angle
* Zoom on release
* Rim / net close-up on score

**UI**

* Circular shot meter
* Green flash for perfect shots
* Rim vibration and net ripple

---

 TENNIS — REACTION ARCADE

**Gameplay**

* Rally-based tapping mechanic
* User taps when ball enters hit zone

**Difficulty Scaling**

* Ball speed increases per rally
* Timing window narrows gradually

**Camera**

* Side-court view
* Micro zoom on hit
* Motion blur at high speed

**UI**

* Timing ring
* Rally counter
* Impact flash feedback

---

## 🎥 CAMERA & VISUAL REALISM REQUIREMENTS

* Smooth lerp camera movement
* Subtle shake on impact
* Depth blur for focus
* Light bloom effects
* Shadow grounding for objects

All visual realism must be achieved using:

* Three.js
* CSS filters
* Lightweight post-processing

---

## 🎧 AUDIO DESIGN

* Footsteps / bounce / racket hit
* Crowd reactions
* Net swish / goal hit
* Volume and pitch react to accuracy

Audio is mandatory and tightly synced to actions.

---

## 📊 SCORING & RANKING

* Arcade score = accuracy × timing × difficulty
* Results affect squad ranking
* Higher ranks increase pressure and difficulty







