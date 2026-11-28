"""
Chowka Bara (Classical 5x5 Indian Board Game)
Server supporting HTTP static files, SQLite records/leaderboard, and WebSocket real-time multiplayer with AI fallback.
"""

import asyncio
import json
import logging
import mimetypes
import os
import random
import secrets
import sqlite3
from pathlib import Path
from websockets.asyncio.server import serve
from websockets.http11 import Response
from websockets.datastructures import Headers

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

BASE_DIR = Path(__file__).parent.resolve()
STATIC_DIR = BASE_DIR / "static"
DB_PATH = BASE_DIR / "chowka_bara.db"

# -------------------------------------------------------------
# DATABASE SETUP (SQLite)
# -------------------------------------------------------------
def init_db():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_code TEXT,
            winner_name TEXT,
            winner_color TEXT,
            total_players INTEGER,
            human_players INTEGER,
            bot_players INTEGER,
            total_turns INTEGER,
            total_cuts INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS leaderboard (
            player_name TEXT PRIMARY KEY,
            matches_played INTEGER DEFAULT 0,
            matches_won INTEGER DEFAULT 0,
            total_cuts INTEGER DEFAULT 0,
            last_played TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

init_db()

def record_game_finished(room):
    try:
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        
        winner_name = room.players[room.winner]["name"] if room.winner is not None else "Unknown"
        winner_color = room.players[room.winner]["color"] if room.winner is not None else "#d4af37"
        
        human_count = sum(1 for p in room.players if not p.get("is_bot", False))
        bot_count = sum(1 for p in room.players if p.get("is_bot", False))
        
        cur.execute("""
            INSERT INTO games (room_code, winner_name, winner_color, total_players, human_players, bot_players, total_turns, total_cuts)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (room.code, winner_name, winner_color, len(room.players), human_count, bot_count, room.turn_count, room.cut_count))
        
        # Update leaderboard for all human players
        for p in room.players:
            if not p.get("is_bot", False):
                name = p["name"]
                is_win = 1 if (room.winner is not None and p["index"] == room.winner) else 0
                cuts = room.player_cuts.get(p["index"], 0)
                
                cur.execute("""
                    INSERT INTO leaderboard (player_name, matches_played, matches_won, total_cuts, last_played)
                    VALUES (?, 1, ?, ?, CURRENT_TIMESTAMP)
                    ON CONFLICT(player_name) DO UPDATE SET
                        matches_played = matches_played + 1,
                        matches_won = matches_won + excluded.matches_won,
                        total_cuts = total_cuts + excluded.total_cuts,
                        last_played = CURRENT_TIMESTAMP
                """, (name, is_win, cuts))

        conn.commit()
        conn.close()
    except Exception as e:
        logging.error(f"Error saving game record: {e}")

def get_leaderboard_data():
    try:
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        cur.execute("""
            SELECT player_name, matches_played, matches_won, total_cuts,
                   ROUND(CAST(matches_won AS FLOAT) / matches_played * 100, 1) as win_rate
            FROM leaderboard
            ORDER BY matches_won DESC, total_cuts DESC
            LIMIT 10
        """)
        rows = cur.fetchall()
        conn.close()
        return [
            {
                "name": r[0],
                "played": r[1],
                "won": r[2],
                "cuts": r[3],
                "win_rate": r[4]
            }
            for r in rows
        ]
    except Exception as e:
        logging.error(f"Error reading leaderboard: {e}")
        return []

def get_recent_games_data():
    try:
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        cur.execute("""
            SELECT room_code, winner_name, winner_color, total_players, human_players, bot_players, total_turns, total_cuts, created_at
            FROM games
            ORDER BY id DESC
            LIMIT 8
        """)
        rows = cur.fetchall()
        conn.close()
        return [
            {
                "room_code": r[0],
                "winner_name": r[1],
                "winner_color": r[2],
                "total_players": r[3],
                "human_players": r[4],
                "bot_players": r[5],
                "turns": r[6],
                "cuts": r[7],
                "date": r[8]
            }
            for r in rows
        ]
    except Exception as e:
        logging.error(f"Error reading recent games: {e}")
        return []

# -------------------------------------------------------------
# BOARD CONFIGURATION & AUTHENTIC 25-STEP PATHS
# -------------------------------------------------------------
PLAYER_PATHS = {
    0: [  # Player 1 (Bottom, Red) - Starts at (4,2)
        [4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],
        [3,2],[3,1],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[2,2]
    ],
    1: [  # Player 2 (Right, Blue) - Starts at (2,4)
        [2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],
        [2,3],[3,3],[3,2],[3,1],[2,1],[1,1],[1,2],[1,3],[2,2]
    ],
    2: [  # Player 3 (Top, Green) - Starts at (0,2)
        [0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],
        [1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,1],[1,1],[2,2]
    ],
    3: [  # Player 4 (Left, Yellow) - Starts at (2,0)
        [2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],
        [2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,2]
    ]
}

SAFE_CELLS = {(4, 2), (2, 4), (0, 2), (2, 0), (2, 2)}
PLAYER_COLORS = ["#d63031", "#0984e3", "#00b894", "#fdcb6e"]
PLAYER_NAMES = ["Red", "Blue", "Green", "Yellow"]

# -------------------------------------------------------------
# ROOM & GAME ENGINE
# -------------------------------------------------------------
class Room:
    def __init__(self, code, host_name):
        self.code = code
        self.host_name = host_name
        self.players = []  # list of dicts: {id, name, ws, index, is_host, is_bot, color, color_name}
        self.status = "waiting"  # waiting, playing, finished
        self.active_player_index = 0
        self.current_roll = None  # {cowries: [0/1]*4, points: int, bonus: bool}
        self.can_roll = True
        self.winner = None
        self.rankings = []
        self.chat_history = []
        self.turn_count = 0
        self.cut_count = 0
        self.player_cuts = {}
        # Pawns: dict player_idx -> list of {id, step_index, finished, pair_id}
        # pair_id: None or integer ID of partner pawn (Jodi)
        self.pawns = {}
        self.has_cut = {}
        self.move_history = []
        self.bot_task = None

    def add_player(self, player_id, name, ws, is_bot=False, avatar="🏹"):
        if len(self.players) >= 4:
            return None
        index = len(self.players)
        player = {
            "id": player_id,
            "name": name,
            "avatar": avatar,
            "ws": ws,
            "index": index,
            "color": PLAYER_COLORS[index],
            "color_name": PLAYER_NAMES[index],
            "is_host": (index == 0),
            "is_bot": is_bot,
            "connected": True
        }
        self.players.append(player)
        return player

    def get_player_by_ws(self, ws):
        for p in self.players:
            if p["ws"] == ws:
                return p
        return None

    def start_game(self):
        # Auto-fill remaining seats with AI Bots up to 4 players!
        bot_avatars = ["🏹", "👑", "⚔️", "🦚"]
        human_count = len(self.players)
        for i in range(human_count, 4):
            bot_name = f"Bot {PLAYER_NAMES[i]} 🤖"
            self.add_player(f"bot_{i}", bot_name, None, is_bot=True, avatar=bot_avatars[i])

        self.status = "playing"
        self.active_player_index = 0
        self.can_roll = True
        self.current_roll = None
        self.winner = None
        self.rankings = []
        self.pawns = {}
        self.has_cut = {}
        self.turn_count = 0
        self.cut_count = 0
        self.player_cuts = {}

        for p in self.players:
            idx = p["index"]
            self.has_cut[idx] = False
            self.player_cuts[idx] = 0
            # All 4 pawns start at Home 'X' (step_index = 0)
            self.pawns[idx] = [
                {"id": i, "step_index": 0, "finished": False, "pair_id": None} for i in range(4)
            ]
        self.log_move(f"Game started! All 4 coins placed in Home '✕'. {self.players[0]['name']}'s turn.")
        return True

    def roll_cowries(self):
        cowries = [random.choice([0, 1]) for _ in range(4)]
        mouths_up = sum(cowries)
        if mouths_up == 0:
            points = 8
            bonus = True
        elif mouths_up == 4:
            points = 4
            bonus = True
        else:
            points = mouths_up
            bonus = False
        
        self.current_roll = {
            "cowries": cowries,
            "points": points,
            "bonus": bonus
        }
        self.can_roll = False
        self.turn_count += 1
        return self.current_roll

    def get_valid_moves(self, player_idx, points):
        valid = []
        if player_idx not in self.pawns:
            return valid
        
        has_cut = self.has_cut.get(player_idx, False)
        visited_partners = set()

        for pawn in self.pawns[player_idx]:
            if pawn["finished"]:
                continue
            if pawn["id"] in visited_partners:
                continue

            cur_step = pawn["step_index"]
            target_step = cur_step + points

            # Cannot overshoot center
            if target_step > 24:
                continue

            # Inner ring entry (steps 16..24) requires at least one cut
            if target_step >= 16 and not has_cut:
                continue

            is_pair = pawn["pair_id"] is not None
            if is_pair:
                visited_partners.add(pawn["pair_id"])

            valid.append({
                "pawn_id": pawn["id"],
                "partner_id": pawn["pair_id"],
                "is_pair": is_pair,
                "from_step": cur_step,
                "to_step": target_step,
                "target_coord": PLAYER_PATHS[player_idx][target_step]
            })
        return valid

    def pair_pawns(self, player_idx, pawn1_id, pawn2_id):
        """Pairs 2 coins of the same player if they occupy the same inner square (steps 16..23)"""
        if player_idx not in self.pawns:
            return False, "Player not found."
        
        p1 = self.pawns[player_idx][pawn1_id]
        p2 = self.pawns[player_idx][pawn2_id]
        
        if p1["finished"] or p2["finished"]:
            return False, "Finished coins cannot be paired."
        
        # Must both be on the exact same inner step (16..23)
        if p1["step_index"] < 16 or p1["step_index"] > 23:
            return False, "Pairing is only allowed in the Inner Track."
        
        if p1["step_index"] != p2["step_index"]:
            return False, "Coins must occupy the exact same square to pair."
        
        p1["pair_id"] = p2["id"]
        p2["pair_id"] = p1["id"]
        self.log_move(f"🔗 {self.players[player_idx]['name']} paired coins #{p1_id+1} and #{p2_id+1} into a JODI!")
        return True, "Coins paired successfully!"

    def execute_move(self, player_idx, pawn_id, points):
        if player_idx != self.active_player_index:
            return False, "Not your turn."
        
        valid_moves = self.get_valid_moves(player_idx, points)
        matched_move = next((m for m in valid_moves if m["pawn_id"] == pawn_id or m.get("partner_id") == pawn_id), None)
        if not matched_move:
            return False, "Invalid move for this coin."

        target_step = matched_move["to_step"]
        pawn = self.pawns[player_idx][matched_move["pawn_id"]]
        partner = self.pawns[player_idx][pawn["pair_id"]] if pawn["pair_id"] is not None else None

        # Advance pawn (and partner if paired Jodi)
        pawn["step_index"] = target_step
        if partner:
            partner["step_index"] = target_step

        target_coord = tuple(matched_move["target_coord"])
        captured = False
        captured_player_name = None

        # Capture logic:
        # A Jodi (pair) cannot be captured by a single token.
        is_attacker_jodi = (partner is not None)
        
        if target_coord not in SAFE_CELLS and target_step < 24:
            for opp_idx, opp_pawns in self.pawns.items():
                if opp_idx == player_idx:
                    continue
                opp_player = self.players[opp_idx]
                for op in opp_pawns:
                    if op["finished"]:
                        continue
                    op_coord = tuple(PLAYER_PATHS[opp_idx][op["step_index"]])
                    if op_coord == target_coord:
                        # Check if opponent is a Jodi
                        is_target_jodi = (op["pair_id"] is not None)
                        if is_target_jodi and not is_attacker_jodi:
                            # A single coin cannot cut a Jodi!
                            continue
                        
                        # Capture! Reset to Home 'X' (step 0)
                        op["step_index"] = 0
                        if is_target_jodi and op["pair_id"] is not None:
                            partner_op = self.pawns[opp_idx][op["pair_id"]]
                            partner_op["step_index"] = 0
                            partner_op["pair_id"] = None
                            op["pair_id"] = None

                        captured = True
                        self.has_cut[player_idx] = True
                        self.cut_count += 1
                        self.player_cuts[player_idx] = self.player_cuts.get(player_idx, 0) + 1
                        captured_player_name = opp_player["name"]

        # Check if finished (Center 24)
        if target_step == 24:
            pawn["finished"] = True
            if partner:
                partner["finished"] = True

        # Check Win
        player_finished = all(p["finished"] for p in self.pawns[player_idx])
        if player_finished and player_idx not in self.rankings:
            self.rankings.append(player_idx)
            if len(self.rankings) == 1:
                self.winner = player_idx
                self.log_move(f"🏆 {self.players[player_idx]['name']} WON 1ST PLACE!")
            else:
                self.log_move(f"🎉 {self.players[player_idx]['name']} completed all coins!")

            if len(self.rankings) >= len(self.players) - 1:
                self.status = "finished"
                record_game_finished(self)

        earned_bonus = (self.current_roll and self.current_roll["bonus"]) or captured
        player_name = self.players[player_idx]["name"]
        
        if captured:
            self.log_move(f"⚔️ {player_name} CUT {captured_player_name}'s coin! Inner ring UNLOCKED + Extra Roll!")
        else:
            self.log_move(f"🎲 {player_name} moved coin #{pawn_id+1} to ({target_coord[0]},{target_coord[1]}).")

        if self.status != "finished":
            if earned_bonus:
                self.can_roll = True
                self.current_roll = None
                self.log_move(f"✨ Bonus roll for {player_name}!")
            else:
                self.advance_turn()
        else:
            self.can_roll = False
            self.current_roll = None

        return True, "Move successful."

    def advance_turn(self):
        self.current_roll = None
        self.can_roll = True
        n = len(self.players)
        for _ in range(n):
            self.active_player_index = (self.active_player_index + 1) % n
            if self.active_player_index not in self.rankings:
                break
        self.log_move(f"👉 Turn: {self.players[self.active_player_index]['name']}")

    def pass_turn_if_no_moves(self):
        if self.current_roll and self.current_roll["bonus"]:
            self.can_roll = True
            self.current_roll = None
            self.log_move(f"No valid moves, but earned a bonus roll!")
        else:
            self.advance_turn()

    def log_move(self, msg):
        self.move_history.append(msg)
        if len(self.move_history) > 40:
            self.move_history.pop(0)

    def serialize(self):
        board_pawns = []
        for p_idx, p_list in self.pawns.items():
            for p in p_list:
                coord = PLAYER_PATHS[p_idx][p["step_index"]] if p["step_index"] >= 0 else None
                board_pawns.append({
                    "player_index": p_idx,
                    "pawn_id": p["id"],
                    "step_index": p["step_index"],
                    "coord": coord,
                    "finished": p["finished"],
                    "pair_id": p.get("pair_id")
                })

        return {
            "code": self.code,
            "status": self.status,
            "active_player_index": self.active_player_index,
            "active_player_name": self.players[self.active_player_index]["name"] if self.players else "",
            "can_roll": self.can_roll,
            "current_roll": self.current_roll,
            "winner": self.winner,
            "rankings": self.rankings,
            "players": [
                {
                    "id": p["id"],
                    "name": p["name"],
                    "avatar": p.get("avatar", "🏹"),
                    "index": p["index"],
                    "color": p["color"],
                    "color_name": p["color_name"],
                    "is_host": p["is_host"],
                    "is_bot": p.get("is_bot", False),
                    "connected": p["connected"],
                    "has_cut": self.has_cut.get(p["index"], False)
                }
                for p in self.players
            ],
            "pawns": board_pawns,
            "has_cut": self.has_cut,
            "move_history": self.move_history[-10:],
            "chat_history": self.chat_history[-20:]
        }

ROOMS = {}

# -------------------------------------------------------------
# BOT AUTOMATION ON SERVER
# -------------------------------------------------------------
async def trigger_server_bot_if_needed(room):
    if room.status != "playing":
        return
    active_player = room.players[room.active_player_index]
    if not active_player.get("is_bot"):
        return

    # Natural delay for thinking
    await asyncio.sleep(0.9)
    if room.status != "playing" or room.active_player_index != active_player["index"]:
        return

    if room.can_roll:
        roll = room.roll_cowries()
        await broadcast_room(room)
        await asyncio.sleep(0.8)

        valid_moves = room.get_valid_moves(active_player["index"], roll["points"])
        if not valid_moves:
            room.log_move(f"🤖 {active_player['name']} has no valid moves.")
            await broadcast_room(room)
            await asyncio.sleep(1.0)
            room.pass_turn_if_no_moves()
            await broadcast_room(room)
            await trigger_server_bot_if_needed(room)
            return

        # Check if bot can pair any 2 coins in inner ring
        bot_idx = active_player["index"]
        unpaired_inner = [p for p in room.pawns[bot_idx] if 16 <= p["step_index"] <= 23 and p["pair_id"] is None and not p["finished"]]
        for i in range(len(unpaired_inner)):
            for j in range(i + 1, len(unpaired_inner)):
                if unpaired_inner[i]["step_index"] == unpaired_inner[j]["step_index"]:
                    room.pair_pawns(bot_idx, unpaired_inner[i]["id"], unpaired_inner[j]["id"])
                    await broadcast_room(room)
                    await asyncio.sleep(0.5)
                    break

        # Evaluate candidate moves
        best_move = valid_moves[0]
        best_score = -9999
        for m in valid_moves:
            score = 0
            tr, tc = m["target_coord"]
            target_key = (tr, tc)
            
            # Swarga finish
            if m["to_step"] == 24:
                score += 5000
            
            # Capture opponent
            if target_key not in SAFE_CELLS and m["to_step"] < 24:
                for opp_idx, opp_pawns in room.pawns.items():
                    if opp_idx == bot_idx:
                        continue
                    for op in opp_pawns:
                        if not op["finished"]:
                            op_coord = tuple(PLAYER_PATHS[opp_idx][op["step_index"]])
                            if op_coord == target_key:
                                score += 3000
                                if not room.has_cut.get(bot_idx, False):
                                    score += 2000
            
            if target_key in SAFE_CELLS:
                score += 350
            if m["from_step"] == 0:
                score += 250
            score += m["to_step"] * 15
            if m.get("is_pair"):
                score += 150

            if score > best_score:
                best_score = score
                best_move = m

        room.execute_move(bot_idx, best_move["pawn_id"], roll["points"])
        await broadcast_room(room)
        await asyncio.sleep(0.6)
        await trigger_server_bot_if_needed(room)

async def broadcast_room(room):
    data = json.dumps({"type": "state_update", "room": room.serialize()})
    for p in room.players:
        if p.get("ws"):
            try:
                await p["ws"].send(data)
            except Exception:
                pass

async def ws_handler(websocket):
    current_room = None
    player_id = None
    try:
        async for raw_message in websocket:
            try:
                msg = json.loads(raw_message)
            except json.JSONDecodeError:
                continue

            action = msg.get("action")

            if action == "create_room":
                name = (msg.get("name") or "Player 1").strip()[:16]
                avatar = msg.get("avatar") or "🏹"
                code = secrets.token_hex(2).upper()
                while code in ROOMS:
                    code = secrets.token_hex(2).upper()
                
                room = Room(code, name)
                ROOMS[code] = room
                player_id = secrets.token_hex(4)
                player = room.add_player(player_id, name, websocket, avatar=avatar)
                current_room = room

                await websocket.send(json.dumps({
                    "type": "room_created",
                    "code": code,
                    "player_id": player_id,
                    "player_index": player["index"]
                }))
                await broadcast_room(room)

            elif action == "join_room":
                code = (msg.get("code") or "").strip().upper()
                name = (msg.get("name") or "Player").strip()[:16]
                avatar = msg.get("avatar") or "👑"
                room = ROOMS.get(code)
                if not room:
                    await websocket.send(json.dumps({"type": "error", "message": "Room not found."}))
                    continue
                if room.status != "waiting":
                    await websocket.send(json.dumps({"type": "error", "message": "Game already in progress."}))
                    continue
                if len(room.players) >= 4:
                    await websocket.send(json.dumps({"type": "error", "message": "Room is full (max 4 players)."}))
                    continue

                player_id = secrets.token_hex(4)
                player = room.add_player(player_id, name, websocket, avatar=avatar)
                current_room = room

                await websocket.send(json.dumps({
                    "type": "room_joined",
                    "code": code,
                    "player_id": player_id,
                    "player_index": player["index"]
                }))
                await broadcast_room(room)

            elif action == "start_game":
                if not current_room:
                    continue
                p = current_room.get_player_by_ws(websocket)
                if not p or not p["is_host"]:
                    await websocket.send(json.dumps({"type": "error", "message": "Only host can start."}))
                    continue
                
                # Start game (will auto-fill AI bots for missing slots up to 4!)
                current_room.start_game()
                await broadcast_room(current_room)
                await trigger_server_bot_if_needed(current_room)

            elif action == "roll":
                if not current_room or current_room.status != "playing":
                    continue
                p = current_room.get_player_by_ws(websocket)
                if not p or p["index"] != current_room.active_player_index:
                    await websocket.send(json.dumps({"type": "error", "message": "Not your turn to roll."}))
                    continue
                if not current_room.can_roll:
                    await websocket.send(json.dumps({"type": "error", "message": "Already rolled, move a coin."}))
                    continue

                roll_result = current_room.roll_cowries()
                valid_moves = current_room.get_valid_moves(p["index"], roll_result["points"])
                if not valid_moves:
                    current_room.log_move(f"Rolled {roll_result['points']}, but has NO valid moves.")
                    await broadcast_room(current_room)
                    await asyncio.sleep(1.2)
                    current_room.pass_turn_if_no_moves()
                    await broadcast_room(current_room)
                    await trigger_server_bot_if_needed(current_room)
                else:
                    await broadcast_room(current_room)

            elif action == "move":
                if not current_room or current_room.status != "playing":
                    continue
                p = current_room.get_player_by_ws(websocket)
                if not p or p["index"] != current_room.active_player_index:
                    await websocket.send(json.dumps({"type": "error", "message": "Not your turn."}))
                    continue
                if not current_room.current_roll:
                    await websocket.send(json.dumps({"type": "error", "message": "Must roll first."}))
                    continue

                pawn_id = int(msg.get("pawn_id", -1))
                points = current_room.current_roll["points"]
                success, reason = current_room.execute_move(p["index"], pawn_id, points)
                if not success:
                    await websocket.send(json.dumps({"type": "error", "message": reason}))
                else:
                    await broadcast_room(current_room)
                    await trigger_server_bot_if_needed(current_room)

            elif action == "pair":
                if not current_room or current_room.status != "playing":
                    continue
                p = current_room.get_player_by_ws(websocket)
                p1_id = int(msg.get("pawn1_id", -1))
                p2_id = int(msg.get("pawn2_id", -1))
                success, reason = current_room.pair_pawns(p["index"], p1_id, p2_id)
                if not success:
                    await websocket.send(json.dumps({"type": "error", "message": reason}))
                else:
                    await broadcast_room(current_room)

            elif action == "chat":
                if not current_room:
                    continue
                p = current_room.get_player_by_ws(websocket)
                text = (msg.get("text") or "").strip()[:100]
                if p and text:
                    entry = {"sender": p["name"], "color": p["color"], "text": text}
                    current_room.chat_history.append(entry)
                    await broadcast_room(current_room)

            elif action == "restart":
                if not current_room:
                    continue
                p = current_room.get_player_by_ws(websocket)
                if p and p["is_host"]:
                    current_room.start_game()
                    await broadcast_room(current_room)
                    await trigger_server_bot_if_needed(current_room)

    except Exception as e:
        logging.warning(f"WebSocket client error: {e}")
    finally:
        if current_room:
            p = current_room.get_player_by_ws(websocket)
            if p:
                p["connected"] = False
                p["ws"] = None
                current_room.log_move(f"⚠️ {p['name']} disconnected.")
                await broadcast_room(current_room)

def process_http_request(connection, request):
    """
    Handle static files and REST API endpoints (/api/leaderboard, /api/records).
    """
    path = request.path.split("?")[0]
    
    # REST API endpoints
    if path == "/api/leaderboard":
        data = get_leaderboard_data()
        body = json.dumps(data).encode("utf-8")
        headers = Headers([
            ("Content-Type", "application/json"),
            ("Content-Length", str(len(body))),
            ("Access-Control-Allow-Origin", "*")
        ])
        return Response(200, "OK", headers, body)

    if path == "/api/records":
        data = get_recent_games_data()
        body = json.dumps(data).encode("utf-8")
        headers = Headers([
            ("Content-Type", "application/json"),
            ("Content-Length", str(len(body))),
            ("Access-Control-Allow-Origin", "*")
        ])
        return Response(200, "OK", headers, body)

    if path == "/" or path == "":
        path = "/index.html"

    # Static file serving
    file_path = STATIC_DIR / path.lstrip("/")
    if file_path.is_file() and str(file_path.resolve()).startswith(str(STATIC_DIR)):
        mime_type, _ = mimetypes.guess_type(str(file_path))
        mime_type = mime_type or "application/octet-stream"
        try:
            with open(file_path, "rb") as f:
                body = f.read()
            headers = Headers([
                ("Content-Type", mime_type),
                ("Content-Length", str(len(body))),
                ("Cache-Control", "no-cache")
            ])
            return Response(200, "OK", headers, body)
        except Exception as e:
            logging.error(f"Error serving {file_path}: {e}")
            return Response(500, "Internal Server Error", Headers(), b"500 Internal Error")
    
    # Allow WebSocket upgrade
    if "upgrade" in [v.lower() for v in request.headers.get_all("connection")]:
        return None

    return Response(404, "Not Found", Headers([("Content-Type", "text/plain")]), b"404 Not Found")

async def main():
    port = int(os.environ.get("PORT", 8080))
    logging.info(f"Starting Chowka Bara server on http://localhost:{port} ...")
    server = await serve(ws_handler, "0.0.0.0", port, process_request=process_http_request)
    print(f"\n========================================================")
    print(f"  CHOWKA BARA PRODUCTION SERVER ACTIVE")
    print(f"  URL:         http://localhost:{port}")
    print(f"  Database:    SQLite records initialized at chowka_bara.db")
    print(f"  Multiplayer: WebSockets + Server AI auto-fill ready")
    print(f"========================================================\n")
    await server.serve_forever()

if __name__ == "__main__":
    asyncio.run(main())
