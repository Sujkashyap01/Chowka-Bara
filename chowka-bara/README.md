# Chowka Bara (Classical 5×5 Indian Board Game)

A web implementation of the ancient Indian board game **Chowka Bara** (also known as *Chowka Bhara*, *Ashta Chamma*, *Katte Mane*, or *Daayam*), played on a classical **5×5 grid** with **4 cowrie shells (kavade)**.

Featuring **Real-time Online Multiplayer** (via WebSockets), **Local Pass & Play**, and **Smart AI Bots**.

---

## 🌟 Features

- **Classical 5×5 Grid Layout**:
  - 16 Outer perimeter squares
  - 8 Inner spiral squares
  - 1 Center square (**Swarga / Mane**)
  - 5 Safe Squares (marked with traditional **✕** marks: 4 outer midpoints + center)
- **Authentic 4-Cowrie Shell (Kavade) Mechanics**:
  - 1 mouth up = 1 point
  - 2 mouths up = 2 points
  - 3 mouths up = 3 points
  - 4 mouths up = **4 points (Chowka!)** + **Bonus Roll** ✨
  - 0 mouths up = **8 points (Ashta / Bara!)** + **Bonus Roll** ✨
- **Authentic Cutting & Inner Ring Rules**:
  - Landing on an opponent pawn on an unsafe square captures ("cuts") it, returning it to their starting nest.
  - Making a cut earns an **immediate extra roll** AND **unlocks the inner ring** for that player!
  - Pawns on Safe Squares (**✕**) can never be captured.
- **3 Game Modes**:
  1. **Online Multiplayer**: Create private rooms, share instant 4-letter room codes or direct invite links, and play in real time with up to 4 players.
  2. **Pass & Play (Local)**: 2 to 4 players on the same machine/screen.
  3. **Play vs AI Bots**: Single player against 1, 2, or 3 smart computer players with heuristic tactical reasoning.
- **Visuals & Audio**:
  - Handcrafted SVG Cowrie shells with 3D shake-and-toss physics.
  - Traditional Indian teakwood, parchment, and royal gold aesthetic.
  - Zero-dependency Web Audio API sound effects (shell clatter, pawn slide, capture chime, fanfare).
  - Responsive design optimized for desktop, tablet, and mobile browsers.

---

## 🚀 Running the Game

### Prerequisites
- Python 3.10+ (tested with Python 3.14)
- `websockets` library (already installed in environment)

### Start the Server
Run the unified Python server from the project directory:
```bash
python server.py
```

Then open your browser to:
**http://localhost:8080**

To play with a friend on your local Wi-Fi / network, share your machine's IP address:
`http://<YOUR_IP>:8080/?room=CODE`
