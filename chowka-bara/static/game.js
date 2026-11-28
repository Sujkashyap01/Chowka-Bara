/**
 * Chowka Bara (Classical 5x5 Indian Board Game)
 * Client Engine supporting:
 * - Enlarged 5x5 Board & Coins with Custom Character Avatars
 * - Animated Cut / Kill Banner with War Gong & Sword Clash FX
 * - Floating Chat Toast Notifications & Audio Chime
 * - Initial Landing Setup (1 Player vs 3 AI Bots, or 2/3/4 Players)
 * - Online Multiplayer Rooms with Instant Links and Server AI Auto-Fill
 * - Jodi (Double Coin Pairing) in Sacred Terracotta Inner Ring
 * - SQLite Persistent Records & Hall of Fame Leaderboard
 */

const PLAYER_PATHS = {
    0: [  // P1: Red (Starts at Bottom Home 'X' [4,2])
        [4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],
        [3,2],[3,1],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[2,2]
    ],
    1: [  // P2: Blue (Starts at Right Home 'X' [2,4])
        [2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],
        [2,3],[3,3],[3,2],[3,1],[2,1],[1,1],[1,2],[1,3],[2,2]
    ],
    2: [  // P3: Green (Starts at Top Home 'X' [0,2])
        [0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],
        [1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,1],[1,1],[2,2]
    ],
    3: [  // P4: Yellow (Starts at Left Home 'X' [2,0])
        [2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],[3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],
        [2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,2]
    ]
};

const SAFE_COORDS = new Set(["4,2", "2,4", "0,2", "2,0", "2,2"]);
const PLAYER_COLORS = ["#d63031", "#0984e3", "#00b894", "#f39c12"];
const PLAYER_NAMES = ["Red", "Blue", "Green", "Yellow"];
const DEFAULT_AVATARS = ["🏹", "⚔️", "🦁", "👑"];

class ChowkaBaraApp {
    constructor() {
        this.mode = "local"; // "local", "online"
        this.selectedHumanCount = 1;
        this.chosenName = "Arjuna";
        this.chosenAvatar = "🏹";
        this.activePlayerIndex = 0;
        this.canRoll = true;
        this.currentRoll = null; // { cowries: [0/1], points: int, bonus: bool }
        this.selectedPawnId = null;
        this.gameStatus = "playing"; // "playing", "finished"
        this.unreadChatCount = 0;
        
        // Players array: { index, name, avatar, isBot, color, pawns: [{id, step, finished, pairId}], hasCut: bool }
        this.players = [];
        this.rankings = [];
        this.moveHistory = [];
        this.potentialPair = null;
        
        // Online WebSocket state
        this.ws = null;
        this.roomCode = null;
        this.myPlayerId = null;
        this.myPlayerIndex = null;
        this.isHost = false;

        this.initDOM();
        this.initBoard();
        this.bindEvents();
        this.checkURLParams();
    }

    initDOM() {
        this.boardGridEl = document.getElementById("boardGrid");
        this.cowriesTrayEl = document.getElementById("cowriesTray");
        this.rollBtn = document.getElementById("rollBtn");
        this.rollPointsBadge = document.getElementById("rollPointsBadge");
        this.rollResultSummary = document.getElementById("rollResultSummary");
        this.turnDot = document.getElementById("turnDot");
        this.turnPlayerAvatar = document.getElementById("turnPlayerAvatar");
        this.turnPlayerName = document.getElementById("turnPlayerName");
        this.turnActionHint = document.getElementById("turnActionHint");
        this.innerTrackBadge = document.getElementById("innerTrackBadge");
        this.activityLogEl = document.getElementById("activityLog");
        this.pairActionContainer = document.getElementById("pairActionContainer");
        this.pairJodiBtn = document.getElementById("pairJodiBtn");
        
        // Customization DOM
        this.playerNameInput = document.getElementById("playerNameInput");
        this.avatarPickerGrid = document.getElementById("avatarPickerGrid");
        
        // Overlays & Notifications
        this.cutOverlay = document.getElementById("cutOverlay");
        this.cutSubtext = document.getElementById("cutSubtext");
        this.chatToastContainer = document.getElementById("chatToastContainer");
        this.moveToastContainer = document.getElementById("moveToastContainer");
        this.chatUnreadBadge = document.getElementById("chatUnreadBadge");
        
        // Modals
        this.welcomeModal = document.getElementById("welcomeModal");
        this.multiChoiceSection = document.getElementById("multiChoiceSection");
        this.rulesModal = document.getElementById("rulesModal");
        this.victoryModal = document.getElementById("victoryModal");
        this.leaderboardModal = document.getElementById("leaderboardModal");
        
        // Online UI elements
        this.roomPill = document.getElementById("roomPill");
        this.roomCodeDisplay = document.getElementById("roomCodeDisplay");
        this.lobbyWaiting = document.getElementById("lobbyWaiting");
        this.lobbyCodeSpan = document.getElementById("lobbyCodeSpan");
        this.lobbyPlayersList = document.getElementById("lobbyPlayersList");
        this.lobbyStartBtn = document.getElementById("lobbyStartBtn");
        this.lobbyStatusMsg = document.getElementById("lobbyStatusMsg");
        
        // Chat UI
        this.tabFeedBtn = document.getElementById("tabFeedBtn");
        this.tabChatBtn = document.getElementById("tabChatBtn");
        this.tabFeed = document.getElementById("tabFeed");
        this.tabChat = document.getElementById("tabChat");
        this.chatMessages = document.getElementById("chatMessages");
        this.chatForm = document.getElementById("chatForm");
        this.chatInput = document.getElementById("chatInput");
    }

    /**
     * Show a brief toast banner for a move.
     */
    showMoveToast(message) {
        const toast = document.createElement('div');
        toast.className = 'move-toast';
        toast.textContent = message;
        this.moveToastContainer.appendChild(toast);
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 2200);
    }

    initBoard() {
        this.boardGridEl.innerHTML = "";
        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 5; c++) {
                const cell = document.createElement("div");
                cell.className = "board-cell";
                cell.setAttribute("data-row", r);
                cell.setAttribute("data-col", c);

                const key = `${r},${c}`;
                // Center cell (2,2) - Swarga
                if (r === 2 && c === 2) {
                    cell.classList.add("center-cell");
                    const emblem = document.createElement("div");
                    emblem.className = "swarga-emblem";
                    emblem.innerHTML = "★";
                    cell.appendChild(emblem);
                } 
                // Safe squares: outer middle cells
                else if (SAFE_COORDS.has(key)) {
                    cell.classList.add("safe-cell");
                    const xMark = document.createElement("div");
                    xMark.className = "safe-x-mark";
                    xMark.innerHTML = "✕";
                    cell.appendChild(xMark);
                }
                // Inner ring cells (r 1..3, c 1..3 except center) - Sacred Terracotta
                else if (r >= 1 && r <= 3 && c >= 1 && c <= 3) {
                    cell.classList.add("inner-cell");
                }

                const cluster = document.createElement("div");
                cluster.className = "pawns-cluster";
                cluster.setAttribute("id", `cluster-${r}-${c}`);
                cell.appendChild(cluster);

                cell.addEventListener("click", () => this.handleCellClick(r, c));
                this.boardGridEl.appendChild(cell);
            }
        }

        // Render initial 4 cowries
        CowrieRenderer.renderContainer(this.cowriesTrayEl, [1, 1, 1, 1]);
    }

    bindEvents() {
        this.rollBtn.addEventListener("click", () => this.handleRollClick());
        window.addEventListener("keydown", (e) => {
            if (e.code === "Space" && e.target.tagName !== "INPUT") {
                e.preventDefault();
                this.handleRollClick();
            }
        });

        // Navigation triggers
        document.getElementById("modeModalBtn").addEventListener("click", () => this.openWelcomeSetup());
        document.getElementById("rulesBtn").addEventListener("click", () => this.openModal(this.rulesModal));
        document.getElementById("leaderboardBtn").addEventListener("click", () => this.openLeaderboard());
        
        document.querySelectorAll("[data-close]").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const targetId = e.currentTarget.getAttribute("data-close");
                this.closeModal(document.getElementById(targetId));
            });
        });

        // Jodi Pairing Button
        this.pairJodiBtn.addEventListener("click", () => this.handlePairClick());

        // Character Avatar Picker Buttons
        document.querySelectorAll(".avatar-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                document.querySelectorAll(".avatar-btn").forEach(b => b.classList.remove("active"));
                e.currentTarget.classList.add("active");
                this.chosenAvatar = e.currentTarget.getAttribute("data-avatar");
            });
        });

        // Player Selection Cards
        document.querySelectorAll(".player-select-card").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const count = parseInt(e.currentTarget.getAttribute("data-players"));
                this.selectedHumanCount = count;
                this.chosenName = (this.playerNameInput.value.trim() || "Arjuna");
                
                document.querySelectorAll(".player-select-card").forEach(c => c.classList.remove("active"));
                e.currentTarget.classList.add("active");

                if (count === 1) {
                    // Instant Solo Play: You vs 3 AI Bots!
                    this.multiChoiceSection.classList.add("hidden");
                    this.closeModal(this.welcomeModal);
                    this.startStandardGame(1);
                } else {
                    // Show options: Create Online Room OR Pass & Play (Same Screen)
                    this.multiChoiceSection.classList.remove("hidden");
                    // Hide the pass-play detail section until user clicks Pass & Play
                    const ppSetup = document.getElementById("passPlaySetup");
                    if (ppSetup) ppSetup.classList.add("hidden");
                    this.multiChoiceSection.scrollIntoView({ behavior: 'smooth' });
                    this.buildExtraPlayersUI();
                }
            });
        });

        // Multi-choice triggers
        document.getElementById("chooseOnlineBtn").addEventListener("click", () => {
            this.chosenName = (this.playerNameInput.value.trim() || "Arjuna");
            this.createOnlineRoom();
        });

        document.getElementById("choosePassPlayBtn").addEventListener("click", () => {
            this.chosenName = (this.playerNameInput.value.trim() || "Arjuna");
            this.closeModal(this.welcomeModal);

            // Collect extra player names/avatars if pass-and-play
            if (this.extraPlayerInputs && this.extraPlayerInputs.length > 0) {
                this.customHumanPlayers = this.extraPlayerInputs.map(inp => ({
                    name: (inp.nameEl && inp.nameEl.value.trim()) || "",
                    avatar: inp.selectedAvatar || "⚔️"
                }));
            } else {
                this.customHumanPlayers = [];
            }

            this.startStandardGame(this.selectedHumanCount);
        });

        // Join Room from Welcome Modal
        document.getElementById("welcomeJoinBtn").addEventListener("click", () => {
            const code = document.getElementById("welcomeJoinCode").value.trim().toUpperCase();
            this.chosenName = (this.playerNameInput.value.trim() || "Player");
            if (!code) {
                alert("Please enter a room code.");
                return;
            }
            this.connectWS(() => {
                this.sendWS({ action: "join_room", code: code, name: this.chosenName, avatar: this.chosenAvatar });
            });
        });

        // Online triggers
        document.getElementById("lobbyStartBtn").addEventListener("click", () => this.startOnlineGameByHost());
        document.getElementById("copyInviteBtn").addEventListener("click", () => this.copyInviteLink());

        // Chat & Feed Tabs
        this.tabFeedBtn.addEventListener("click", () => {
            this.tabFeedBtn.classList.add("active");
            this.tabChatBtn.classList.remove("active");
            this.tabFeed.classList.remove("hidden");
            this.tabChat.classList.add("hidden");
        });

        this.tabChatBtn.addEventListener("click", () => {
            this.tabChatBtn.classList.add("active");
            this.tabFeedBtn.classList.remove("active");
            this.tabChat.classList.remove("hidden");
            this.tabFeed.classList.add("hidden");
            // Clear unread badge
            this.unreadChatCount = 0;
            this.chatUnreadBadge.classList.add("hidden");
            this.chatUnreadBadge.textContent = "0";
        });

        this.chatForm.addEventListener("submit", (e) => {
            e.preventDefault();
            this.handleSendChat();
        });

        // Sound Toggle
        const soundBtn = document.getElementById("soundToggleBtn");
        soundBtn.addEventListener("click", () => {
            window.soundFX.enabled = !window.soundFX.enabled;
            soundBtn.textContent = window.soundFX.enabled ? "🔊" : "🔇";
        });

        // Play Again
        document.getElementById("playAgainBtn").addEventListener("click", () => {
            this.closeModal(this.victoryModal);
            if (this.mode === "online" && this.isHost) {
                this.sendWS({ action: "restart" });
            } else {
                this.startStandardGame(this.selectedHumanCount);
            }
        });
    }

    checkURLParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const room = urlParams.get("room");
        if (room) {
            this.openModal(this.welcomeModal);
            document.getElementById("welcomeJoinCode").value = room.toUpperCase();
            this.connectWS(() => {
                this.sendWS({ action: "join_room", code: room.toUpperCase(), name: "Guest", avatar: "🦚" });
            });
        } else {
            this.openWelcomeSetup();
        }
    }

    openWelcomeSetup() {
        this.multiChoiceSection.classList.add("hidden");
        this.lobbyWaiting.classList.add("hidden");
        document.querySelectorAll(".player-select-card").forEach(c => c.classList.remove("active"));
        this.openModal(this.welcomeModal);
    }

    openModal(modal) {
        if (modal) modal.classList.remove("hidden");
    }

    closeModal(modal) {
        if (modal) modal.classList.add("hidden");
    }

    /* -------------------------------------------------------------
       DRAMATIC CUT / KILL NOTIFICATION OVERLAY
       ------------------------------------------------------------- */
    showCutBanner(attackerName, victimName) {
        window.soundFX.playCapture();
        this.cutSubtext.textContent = `${attackerName} captured ${victimName}'s coin!`;
        this.cutOverlay.classList.remove("hidden");
        setTimeout(() => {
            this.cutOverlay.classList.add("hidden");
        }, 2200);
    }

    /* -------------------------------------------------------------
       FLOATING CHAT TOAST NOTIFICATION
       ------------------------------------------------------------- */
    showChatToast(sender, text, color) {
        window.soundFX.playChatPing();

        const toast = document.createElement("div");
        toast.className = "chat-toast";
        toast.innerHTML = `
            <span style="font-size: 18px;">💬</span>
            <div>
                <strong style="color: ${color || 'var(--gold-bright)'}">${sender}:</strong> ${text}
            </div>
        `;
        this.chatToastContainer.appendChild(toast);

        // Remove after 3.2s
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 3400);

        // If chat tab not active, increment unread badge
        if (this.tabChat.classList.contains("hidden")) {
            this.unreadChatCount++;
            this.chatUnreadBadge.textContent = this.unreadChatCount;
            this.chatUnreadBadge.classList.remove("hidden");
        }
    }

    /* -------------------------------------------------------------
       GAME SETUP: ALL 4 COINS START IN HOME 'X' (STEP 0)
       ------------------------------------------------------------- */
    startStandardGame(humanCount = 1) {
        this.disconnectWS();
        this.mode = "local";
        this.selectedHumanCount = humanCount;
        this.roomPill.classList.add("hidden");

        const customName = this.chosenName || "Arjuna";
        const customAvatar = this.chosenAvatar || "🏹";

        this.players = [];
        for (let i = 0; i < 4; i++) {
            const isHuman = (i < humanCount);
            let name, avatar;

            if (i === 0) {
                name = customName;
                avatar = customAvatar;
            } else if (isHuman) {
                // Use custom pass-and-play input if available
                const extra = this.customHumanPlayers && this.customHumanPlayers[i - 1];
                name = (extra && extra.name) ? extra.name : `Player ${i + 1}`;
                avatar = (extra && extra.avatar) ? extra.avatar : DEFAULT_AVATARS[i];
            } else {
                name = `Bot ${PLAYER_NAMES[i]} 🤖`;
                avatar = DEFAULT_AVATARS[i];
            }

            this.players.push({
                index: i,
                name: name,
                avatar: avatar,
                isBot: !isHuman,
                color: PLAYER_COLORS[i],
                hasCut: false,
                pawns: [
                    { id: 0, step: 0, finished: false, pairId: null },
                    { id: 1, step: 0, finished: false, pairId: null },
                    { id: 2, step: 0, finished: false, pairId: null },
                    { id: 3, step: 0, finished: false, pairId: null }
                ]
            });
        }
        this.resetGameState();
        const botCount = 4 - humanCount;
        if (botCount > 0) {
            this.logMessage(`🎮 Game started: ${humanCount} Human (${customName} ${customAvatar}) + ${botCount} AI Bots.`);
        } else {
            this.logMessage(`🎮 Game started: 4 Human Players.`);
        }
    }

    resetGameState() {
        this.activePlayerIndex = 0;
        this.canRoll = true;
        this.currentRoll = null;
        this.selectedPawnId = null;
        this.potentialPair = null;
        this.gameStatus = "playing";
        this.rankings = [];
        this.rollPointsBadge.classList.add("hidden");
        this.rollResultSummary.textContent = "Roll the cowrie shells to start!";
        this.rollResultSummary.className = "roll-result-summary";

        this.clearHighlights();
        this.checkPairOpportunity();
        this.updateBoardPawns();
        this.renderPawnNametags();
        this.updateTurnUI();
    }

    /* -------------------------------------------------------------
       ROLL & MOVE LOGIC (EXACT POINT ADVANCEMENT & JODI COINS)
       ------------------------------------------------------------- */
    handleRollClick() {
        if (!this.canRoll || this.gameStatus !== "playing") return;

        if (this.mode === "online") {
            if (this.myPlayerIndex !== this.activePlayerIndex) return;
            this.sendWS({ action: "roll" });
            return;
        }

        const activePlayer = this.players[this.activePlayerIndex];
        if (activePlayer.isBot) return;

        this.executeRoll();
    }

    executeRoll() {
        this.canRoll = false;
        this.rollBtn.disabled = true;

        window.soundFX.playCowrieClatter();
        const cowries = [
            Math.random() < 0.5 ? 1 : 0,
            Math.random() < 0.5 ? 1 : 0,
            Math.random() < 0.5 ? 1 : 0,
            Math.random() < 0.5 ? 1 : 0
        ];
        CowrieRenderer.renderContainer(this.cowriesTrayEl, cowries, true);

        const mouthsUp = cowries.reduce((a, b) => a + b, 0);
        let points = mouthsUp;
        let bonus = false;
        let title = "";

        if (mouthsUp === 0) {
            points = 8;
            bonus = true;
            title = "ASHTA / BARA! (8)";
        } else if (mouthsUp === 4) {
            points = 4;
            bonus = true;
            title = "CHOWKA! (4)";
        } else {
            title = `${points} Point${points > 1 ? 's' : ''}`;
        }

        this.currentRoll = { cowries, points, bonus };
        this.rollPointsBadge.textContent = points;
        this.rollPointsBadge.classList.remove("hidden");

        const activePlayer = this.players[this.activePlayerIndex];
        let summaryText = `${activePlayer.name} ${activePlayer.avatar} rolled ${title}`;
        if (bonus) {
            summaryText += " ✨ Bonus Roll!";
            window.soundFX.playBonusTurn();
            this.rollResultSummary.className = "roll-result-summary bonus";
        } else {
            this.rollResultSummary.className = "roll-result-summary";
        }
        this.rollResultSummary.textContent = summaryText;

        const validMoves = this.getValidMoves(this.activePlayerIndex, points);
        if (validMoves.length === 0) {
            this.logMessage(`🎲 ${activePlayer.name} rolled ${points}, but has NO valid moves.`);
            setTimeout(() => {
                if (bonus) {
                    this.canRoll = true;
                    this.rollBtn.disabled = false;
                    this.rollResultSummary.textContent = "No valid moves, but earned bonus roll! Roll again.";
                    if (activePlayer.isBot) this.triggerBotTurn();
                } else {
                    this.advanceTurn();
                }
            }, 1200);
            return;
        }

        this.turnActionHint.textContent = `Click any glowing coin to move ${points} square${points > 1 ? 's' : ''}`;
        this.checkPairOpportunity();
        this.updateBoardPawns();
        this.renderPawnNametags();
        this.updateTurnUI();

        if (activePlayer.isBot) {
            setTimeout(() => this.executeBotMove(validMoves), 800);
        }
    }

    getValidMoves(playerIdx, points) {
        const player = this.players[playerIdx];
        const valid = [];
        if (!player) return valid;

        const visitedPartners = new Set();

        player.pawns.forEach(pawn => {
            if (pawn.finished) return;
            if (visitedPartners.has(pawn.id)) return;

            const targetStep = pawn.step + points;
            if (targetStep > 24) return;

            if (targetStep >= 16 && !player.hasCut) return;

            const isPair = pawn.pairId !== null;
            if (isPair) visitedPartners.add(pawn.pairId);

            valid.push({
                pawnId: pawn.id,
                partnerId: pawn.pairId,
                isPair: isPair,
                fromStep: pawn.step,
                toStep: targetStep,
                coord: PLAYER_PATHS[playerIdx][targetStep]
            });
        });
        return valid;
    }

    checkPairOpportunity() {
        const player = this.players[this.activePlayerIndex];
        if (!player || player.isBot) {
            this.pairActionContainer.classList.add("hidden");
            this.potentialPair = null;
            return;
        }

        const innerUnpaired = player.pawns.filter(p => 16 <= p.step && p.step <= 23 && p.pairId === null && !p.finished);
        let foundPair = null;

        for (let i = 0; i < innerUnpaired.length; i++) {
            for (let j = i + 1; j < innerUnpaired.length; j++) {
                if (innerUnpaired[i].step === innerUnpaired[j].step) {
                    foundPair = { p1: innerUnpaired[i].id, p2: innerUnpaired[j].id, step: innerUnpaired[i].step };
                    break;
                }
            }
            if (foundPair) break;
        }

        if (foundPair) {
            this.potentialPair = foundPair;
            this.pairActionContainer.classList.remove("hidden");
        } else {
            this.pairActionContainer.classList.add("hidden");
            this.potentialPair = null;
        }
    }

    handlePairClick() {
        if (!this.potentialPair) return;
        const { p1, p2 } = this.potentialPair;

        if (this.mode === "online") {
            this.sendWS({ action: "pair", pawn1_id: p1, pawn2_id: p2 });
            this.pairActionContainer.classList.add("hidden");
            return;
        }

        const player = this.players[this.activePlayerIndex];
        player.pawns[p1].pairId = p2;
        player.pawns[p2].pairId = p1;

        window.soundFX.playBonusTurn();
        this.logMessage(`🔗 ${player.name} formed a JODI (Paired Coins) on the inner track!`);
        this.pairActionContainer.classList.add("hidden");
        this.potentialPair = null;
        this.updateBoardPawns();
        this.renderPawnNametags();
    }

    highlightMoveTarget(pawnId) {
        if (!this.currentRoll) return;
        this.selectedPawnId = pawnId;
        this.clearHighlights();

        const validMoves = this.getValidMoves(this.activePlayerIndex, this.currentRoll.points);
        const match = validMoves.find(m => m.pawnId === pawnId || m.partnerId === pawnId);
        if (match) {
            const [r, c] = match.coord;
            const targetCell = document.querySelector(`.board-cell[data-row="${r}"][data-col="${c}"]`);
            if (targetCell) targetCell.classList.add("valid-target");
        }
    }

    handleCellClick(r, c) {
        if (this.selectedPawnId === null || !this.currentRoll) return;

        const validMoves = this.getValidMoves(this.activePlayerIndex, this.currentRoll.points);
        const match = validMoves.find(m => m.pawnId === this.selectedPawnId || m.partnerId === this.selectedPawnId);
        if (match && match.coord[0] === r && match.coord[1] === c) {
            this.makeMove(this.selectedPawnId);
        }
    }

    makeMove(pawnId) {
        if (!this.currentRoll) return;

        if (this.mode === "online") {
            this.sendWS({ action: "move", pawn_id: pawnId });
            this.selectedPawnId = null;
            this.clearHighlights();
            return;
        }

        const playerIdx = this.activePlayerIndex;
        const player = this.players[playerIdx];
        const pawn = player.pawns[pawnId];
        const partner = pawn.pairId !== null ? player.pawns[pawn.pairId] : null;

        const points = this.currentRoll.points;
        const validMoves = this.getValidMoves(playerIdx, points);
        const match = validMoves.find(m => m.pawnId === pawnId || m.partnerId === pawnId);
        if (!match) return;

        pawn.step = match.toStep;
        if (partner) {
            partner.step = match.toStep;
        }

        const [tr, tc] = match.coord;
        const targetCoordKey = `${tr},${tc}`;

        window.soundFX.playPawnMove();

        let captured = false;
        let capturedPlayerName = "";
        const isAttackerJodi = (partner !== null);

        // Check Capture on Non-Safe square
        if (!SAFE_COORDS.has(targetCoordKey) && pawn.step < 24) {
            this.players.forEach(opp => {
                if (opp.index === playerIdx) return;
                opp.pawns.forEach(op => {
                    if (op.finished) return;
                    const opCoord = PLAYER_PATHS[opp.index][op.step];
                    if (opCoord[0] === tr && opCoord[1] === tc) {
                        const isTargetJodi = (op.pairId !== null);
                        if (isTargetJodi && !isAttackerJodi) return;

                        op.step = 0;
                        if (isTargetJodi && op.pairId !== null) {
                            const partnerOp = opp.pawns[op.pairId];
                            partnerOp.step = 0;
                            partnerOp.pairId = null;
                            op.pairId = null;
                        }

                        captured = true;
                        capturedPlayerName = opp.name;
                    }
                });
            });
        }

        if (captured) {
            player.hasCut = true;
            this.showCutBanner(player.name, capturedPlayerName);
            this.logMessage(`⚔️ ${player.name} CUT ${capturedPlayerName}'s coin! Inner ring UNLOCKED + Extra Roll!`);
        } else {
            const label = partner ? "JODI (Pair)" : `coin #${pawnId + 1}`;
            this.logMessage(`🎲 ${player.name} moved ${label} ${points} squares to (${tr},${tc}).`);
        }

        // Swarga check
        if (pawn.step === 24) {
            pawn.finished = true;
            if (partner) partner.finished = true;
            this.logMessage(`🌟 ${player.name}'s coin reached SWARGA!`);
        }

        // Check Win
        const playerFinished = player.pawns.every(p => p.finished);
        if (playerFinished && !this.rankings.includes(playerIdx)) {
            this.rankings.push(playerIdx);
            if (this.rankings.length === 1) {
                this.celebrateVictory(player);
            }
        }

        const bonusEarned = this.currentRoll.bonus || captured;
        this.selectedPawnId = null;
        this.clearHighlights();
        this.checkPairOpportunity();
        this.updateBoardPawns();
        this.renderPawnNametags();

        // Show move toast
        if (!captured) {
            const label = partner ? "Jodi" : `coin #${pawnId + 1}`;
            this.showMoveToast(`${player.avatar} ${player.name} moved ${label} +${points}`);
        }

        // Flash destination cell
        const destCell = document.querySelector(`.board-cell[data-row="${tr}"][data-col="${tc}"]`);
        if (destCell) {
            destCell.classList.add("recent-move-pulse");
            setTimeout(() => destCell.classList.remove("recent-move-pulse"), 900);
        }

        if (this.gameStatus === "finished") return;

        if (bonusEarned) {
            this.canRoll = true;
            this.currentRoll = null;
            this.rollResultSummary.textContent = `${player.name} earned an Extra Roll!`;
            this.rollResultSummary.className = "roll-result-summary bonus";
            this.updateTurnUI();
            if (player.isBot) {
                setTimeout(() => this.triggerBotTurn(), 800);
            }
        } else {
            this.advanceTurn();
        }
    }

    advanceTurn() {
        this.currentRoll = null;
        this.canRoll = true;
        this.selectedPawnId = null;
        this.clearHighlights();

        const n = this.players.length;
        for (let i = 0; i < n; i++) {
            this.activePlayerIndex = (this.activePlayerIndex + 1) % n;
            if (!this.rankings.includes(this.activePlayerIndex)) break;
        }

        this.checkPairOpportunity();
        this.updateBoardPawns();
        this.renderPawnNametags();
        this.updateTurnUI();

        const nextPlayer = this.players[this.activePlayerIndex];
        if (nextPlayer.isBot && this.gameStatus === "playing") {
            setTimeout(() => this.triggerBotTurn(), 800);
        }
    }

    /* -------------------------------------------------------------
       SMART BOT (AI) WITH JODI HEURISTICS
       ------------------------------------------------------------- */
    triggerBotTurn() {
        if (this.gameStatus !== "playing") return;
        const bot = this.players[this.activePlayerIndex];
        if (!bot || !bot.isBot) return;

        this.executeRoll();
    }

    executeBotMove(validMoves) {
        if (!validMoves || validMoves.length === 0) return;
        const botIdx = this.activePlayerIndex;
        const bot = this.players[botIdx];

        // Check if bot can pair any coins
        const innerUnpaired = bot.pawns.filter(p => 16 <= p.step && p.step <= 23 && p.pairId === null && !p.finished);
        for (let i = 0; i < innerUnpaired.length; i++) {
            for (let j = i + 1; j < innerUnpaired.length; j++) {
                if (innerUnpaired[i].step === innerUnpaired[j].step) {
                    innerUnpaired[i].pairId = innerUnpaired[j].id;
                    innerUnpaired[j].pairId = innerUnpaired[i].id;
                    this.logMessage(`🔗 ${bot.name} paired coins into a JODI!`);
                    break;
                }
            }
        }

        let bestMove = validMoves[0];
        let bestScore = -9999;

        validMoves.forEach(m => {
            let score = 0;
            const [tr, tc] = m.coord;
            const targetCoordKey = `${tr},${tc}`;

            // Swarga
            if (m.toStep === 24) score += 5000;

            // Capture
            if (!SAFE_COORDS.has(targetCoordKey) && m.toStep < 24) {
                this.players.forEach(opp => {
                    if (opp.index === botIdx) return;
                    opp.pawns.forEach(op => {
                        if (!op.finished) {
                            const opCoord = PLAYER_PATHS[opp.index][op.step];
                            if (opCoord[0] === tr && opCoord[1] === tc) {
                                score += 3000;
                                if (!bot.hasCut) score += 2000;
                            }
                        }
                    });
                });
            }

            if (SAFE_COORDS.has(targetCoordKey)) score += 350;
            if (m.fromStep === 0) score += 250;
            score += m.toStep * 15;
            if (m.isPair) score += 150;

            if (score > bestScore) {
                bestScore = score;
                bestMove = m;
            }
        });

        this.makeMove(bestMove.pawnId);
    }

    /* -------------------------------------------------------------
       ONLINE MULTIPLAYER WEBSOCKETS (ROOMS & SERVER AI FALLBACK)
       ------------------------------------------------------------- */
    connectWS(callback) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            if (callback) callback();
            return;
        }

        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws`;
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
            console.log("WebSocket connected to", wsUrl);
            if (callback) callback();
        };

        this.ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                this.handleServerMessage(msg);
            } catch (e) {
                console.error("WS Parse error", e);
            }
        };

        this.ws.onclose = () => {
            if (this.mode === "online") {
                this.logMessage("⚠️ Disconnected from online room.");
            }
        };
    }

    disconnectWS() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    sendWS(obj) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(obj));
        }
    }

    createOnlineRoom() {
        this.connectWS(() => {
            this.sendWS({ 
                action: "create_room", 
                name: this.chosenName || "Player 1", 
                avatar: this.chosenAvatar || "🏹" 
            });
        });
    }

    startOnlineGameByHost() {
        this.sendWS({ action: "start_game" });
    }

    handleServerMessage(msg) {
        if (msg.type === "room_created" || msg.type === "room_joined") {
            this.mode = "online";
            this.roomCode = msg.code;
            this.myPlayerId = msg.player_id;
            this.myPlayerIndex = msg.player_index;
            this.isHost = (msg.player_index === 0);

            this.roomPill.classList.remove("hidden");
            this.roomCodeDisplay.textContent = msg.code;
            this.lobbyCodeSpan.textContent = msg.code;
            this.multiChoiceSection.classList.add("hidden");
            this.lobbyWaiting.classList.remove("hidden");

            if (this.isHost) {
                this.lobbyStartBtn.classList.remove("hidden");
                this.lobbyStatusMsg.textContent = "Start whenever ready! Remaining slots are auto-filled by AI.";
            } else {
                this.lobbyStartBtn.classList.add("hidden");
                this.lobbyStatusMsg.textContent = "Waiting for Host to start...";
            }
        } else if (msg.type === "state_update") {
            this.applyOnlineState(msg.room);
        } else if (msg.type === "error") {
            alert(msg.message);
        }
    }

    applyOnlineState(roomState) {
        if (roomState.status === "playing") {
            this.closeModal(this.welcomeModal);
        }
        this.gameStatus = roomState.status;
        this.activePlayerIndex = roomState.active_player_index;
        this.canRoll = roomState.can_roll;
        this.currentRoll = roomState.current_roll;
        this.rankings = roomState.rankings || [];

        // Track cuts for dramatic banner
        const prevHistory = this.moveHistory.length;

        this.players = roomState.players.map(p => ({
            index: p.index,
            name: p.name + (p.index === this.myPlayerIndex ? " (You)" : ""),
            avatar: p.avatar || DEFAULT_AVATARS[p.index],
            isBot: p.is_bot,
            color: p.color,
            hasCut: p.has_cut,
            pawns: [
                { id: 0, step: 0, finished: false, pairId: null },
                { id: 1, step: 0, finished: false, pairId: null },
                { id: 2, step: 0, finished: false, pairId: null },
                { id: 3, step: 0, finished: false, pairId: null }
            ]
        }));

        if (roomState.pawns) {
            roomState.pawns.forEach(bp => {
                const player = this.players[bp.player_index];
                if (player && player.pawns[bp.pawn_id]) {
                    player.pawns[bp.pawn_id].step = bp.step_index;
                    player.pawns[bp.pawn_id].finished = bp.finished;
                    player.pawns[bp.pawn_id].pairId = bp.pair_id;
                }
            });
        }

        if (roomState.current_roll) {
            CowrieRenderer.renderContainer(this.cowriesTrayEl, roomState.current_roll.cowries);
            this.rollPointsBadge.textContent = roomState.current_roll.points;
            this.rollPointsBadge.classList.remove("hidden");
            this.rollResultSummary.textContent = `${roomState.active_player_name} rolled ${roomState.current_roll.points} pts.`;
        } else {
            this.rollPointsBadge.classList.add("hidden");
            this.rollResultSummary.textContent = `${roomState.active_player_name}'s turn to roll!`;
        }

        // Sync Move History & check for CUT
        if (roomState.move_history && roomState.move_history.length > 0) {
            const latest = roomState.move_history[roomState.move_history.length - 1];
            if (this.moveHistory[this.moveHistory.length - 1] !== latest) {
                this.logMessage(latest);
                if (latest.includes("CUT") && prevHistory > 0) {
                    this.showCutBanner("Combat Alert", latest);
                }
            }
        }

        // Sync Chat History
        if (roomState.chat_history) {
            const prevChatCount = this.chatMessages.children.length;
            this.renderChatMessages(roomState.chat_history);
            if (roomState.chat_history.length > prevChatCount && prevChatCount > 0) {
                const latestMsg = roomState.chat_history[roomState.chat_history.length - 1];
                this.showChatToast(latestMsg.sender, latestMsg.text, latestMsg.color);
            }
        }

        if (roomState.status === "waiting") {
            this.lobbyPlayersList.innerHTML = roomState.players.map(p => `
                <div class="lobby-player-row">
                    <span style="color: ${p.color}; font-weight: bold;">● ${p.avatar || '👤'} ${p.name} ${p.is_host ? '👑 (Host)' : ''}</span>
                    <span>${p.connected ? '✅ Ready' : '❌ Left'}</span>
                </div>
            `).join("");
        }

        if (roomState.status === "finished" && roomState.winner !== null) {
            const winnerPlayer = this.players[roomState.winner];
            if (winnerPlayer) this.celebrateVictory(winnerPlayer);
        }

        this.checkPairOpportunity();
        this.updateBoardPawns();
        this.renderPawnNametags();
        this.updateTurnUI();
    }

    copyInviteLink() {
        const link = `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
        navigator.clipboard.writeText(link).then(() => {
            alert(`Invite link copied to clipboard!\n${link}`);
        });
    }

    handleSendChat() {
        const text = this.chatInput.value.trim();
        if (!text) return;
        this.chatInput.value = "";

        if (this.mode === "online") {
            this.sendWS({ action: "chat", text: text });
        } else {
            const activePlayer = this.players[this.activePlayerIndex];
            const msg = { sender: `${activePlayer.name} ${activePlayer.avatar}`, color: activePlayer.color, text: text };
            this.appendChatMessage(msg);
            this.showChatToast(msg.sender, msg.text, msg.color);
        }
    }

    appendChatMessage(msg) {
        if (this.chatMessages.querySelector(".chat-placeholder")) {
            this.chatMessages.innerHTML = "";
        }
        const div = document.createElement("div");
        div.className = "chat-msg";
        div.innerHTML = `<span class="chat-sender" style="color: ${msg.color}">${msg.sender}:</span><span>${msg.text}</span>`;
        this.chatMessages.appendChild(div);
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    renderChatMessages(history) {
        this.chatMessages.innerHTML = "";
        history.forEach(msg => {
            const div = document.createElement("div");
            div.className = "chat-msg";
            div.innerHTML = `<span class="chat-sender" style="color: ${msg.color}">${msg.sender}:</span><span>${msg.text}</span>`;
            this.chatMessages.appendChild(div);
        });
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    /* -------------------------------------------------------------
       BOARD COINS RENDERING ON 5X5 GRID WITH CHARACTER ICONS
       ------------------------------------------------------------- */
    updateBoardPawns() {
        document.querySelectorAll(".pawns-cluster").forEach(c => c.innerHTML = "");

        const isMyTurn = (this.mode === "online") ? (this.myPlayerIndex === this.activePlayerIndex) : true;
        const activePlayer = this.players[this.activePlayerIndex];

        // Inner ring locked/unlocked visuals
        const innerUnlocked = activePlayer ? activePlayer.hasCut : false;
        document.querySelectorAll(".board-cell.inner-cell").forEach(cell => {
            if (innerUnlocked) {
                cell.classList.add("unlocked-view");
                cell.title = "Inner Track: Unlocked (Capture made!)";
            } else {
                cell.classList.remove("unlocked-view");
                cell.title = "Inner Track: Locked (Must capture an opponent token first!)";
            }
        });

        // Group board pawns by coordinate
        const coordMap = new Map();
        this.players.forEach(p => {
            p.pawns.forEach(pawn => {
                if (pawn.step >= 0) {
                    const coord = PLAYER_PATHS[p.index][pawn.step];
                    const key = `${coord[0]},${coord[1]}`;
                    if (!coordMap.has(key)) coordMap.set(key, []);
                    coordMap.get(key).push({ player: p, pawn });
                }
            });
        });

        let validMovePawnIds = new Set();
        if (this.currentRoll && isMyTurn && !activePlayer.isBot) {
            const moves = this.getValidMoves(this.activePlayerIndex, this.currentRoll.points);
            moves.forEach(m => {
                validMovePawnIds.add(m.pawnId);
                if (m.partnerId !== null) validMovePawnIds.add(m.partnerId);
            });
        }

        coordMap.forEach((pawnList, key) => {
            const [r, c] = key.split(",");
            const cluster = document.getElementById(`cluster-${r}-${c}`);
            if (!cluster) return;

            const count = pawnList.length;
            pawnList.forEach(item => {
                const { player, pawn } = item;
                const pEl = document.createElement("div");
                const isJodi = (pawn.pairId !== null);
                
                pEl.className = `pawn-piece ${count === 1 ? 'single-pawn' : ''} ${isJodi ? 'is-jodi' : ''} ${this.selectedPawnId === pawn.id && player.index === this.activePlayerIndex ? 'selected' : ''}`;
                pEl.style.setProperty("--pawn-color", player.color);
                
                // Show Character Avatar Icon on the coin!
                const icon = pawn.finished ? "★" : (isJodi ? "🔗" : (player.avatar || "●"));
                pEl.innerHTML = `${icon}<span class="pawn-num-badge">${pawn.id + 1}</span>`;

                pEl.title = `${player.name}'s Coin #${pawn.id + 1}`;

                if (player.index === this.activePlayerIndex && validMovePawnIds.has(pawn.id)) {
                    pEl.classList.add("clickable");
                    pEl.title = isJodi 
                        ? `Click to move JODI (2 Paired Coins) by ${this.currentRoll.points} squares!`
                        : `Click to move ${player.name}'s coin by ${this.currentRoll.points} squares!`;

                    pEl.addEventListener("mouseenter", () => {
                        this.highlightMoveTarget(pawn.id);
                    });

                    pEl.addEventListener("click", (e) => {
                        e.stopPropagation();
                        this.makeMove(pawn.id);
                    });
                }

                cluster.appendChild(pEl);
            });
        });
    }

    updateTurnUI() {
        const activePlayer = this.players[this.activePlayerIndex];
        if (!activePlayer) return;

        this.turnDot.style.background = activePlayer.color;
        this.turnDot.style.boxShadow = `0 0 10px ${activePlayer.color}`;
        this.turnPlayerAvatar.textContent = activePlayer.avatar || "🏹";
        this.turnPlayerName.textContent = `${activePlayer.name}'s Turn`;
        this.turnPlayerName.style.color = activePlayer.color;

        if (activePlayer.hasCut) {
            this.innerTrackBadge.className = "inner-track-badge unlocked";
            this.innerTrackBadge.textContent = "⚔️ Inner Ring: Unlocked";
        } else {
            this.innerTrackBadge.className = "inner-track-badge";
            this.innerTrackBadge.textContent = "🔒 Inner Ring: Locked";
        }

        const isMyTurn = (this.mode === "online") ? (this.myPlayerIndex === this.activePlayerIndex) : true;

        if (this.mode === "online") {
            if (isMyTurn) {
                this.rollBtn.disabled = !this.canRoll;
                this.turnActionHint.textContent = this.canRoll ? "Roll the 4 cowrie shells." : `Click any glowing coin to move ${this.currentRoll?.points} squares.`;
            } else {
                this.rollBtn.disabled = true;
                this.turnActionHint.textContent = `Waiting for ${activePlayer.name}...`;
            }
        } else {
            if (activePlayer.isBot) {
                this.rollBtn.disabled = true;
                this.turnActionHint.textContent = `${activePlayer.name} is thinking...`;
            } else {
                this.rollBtn.disabled = !this.canRoll;
                this.turnActionHint.textContent = this.canRoll ? "Roll cowries (or Spacebar)." : `Click any glowing coin to move ${this.currentRoll?.points} squares.`;
            }
        }
    }

    clearHighlights() {
        document.querySelectorAll(".board-cell.valid-target").forEach(c => c.classList.remove("valid-target"));
    }

    celebrateVictory(winner) {
        this.gameStatus = "finished";
        window.soundFX.playVictory();

        document.getElementById("victoryTitle").textContent = "VICTORY!";
        document.getElementById("victorySubtitle").textContent = `${winner.name} ${winner.avatar} has guided all 4 coins to Swarga!`;

        const rankingsBox = document.getElementById("rankingsBox");
        rankingsBox.innerHTML = this.rankings.map((pid, idx) => `
            <div class="ranking-item">
                <span style="font-weight: bold; color: var(--gold-bright);">#${idx + 1}</span>
                <span style="color: ${this.players[pid].color}; font-weight: bold;">${this.players[pid].avatar} ${this.players[pid].name}</span>
                <span>👑 Champion</span>
            </div>
        `).join("");

        this.openModal(this.victoryModal);
    }

    async openLeaderboard() {
        this.openModal(this.leaderboardModal);
        const tbodyLeaders = document.getElementById("leaderboardTbody");
        const tbodyRecent = document.getElementById("recentGamesTbody");
        
        try {
            const [respL, respR] = await Promise.all([
                fetch("/api/leaderboard"),
                fetch("/api/records")
            ]);
            const leaders = await respL.json();
            const recent = await respR.json();

            if (leaders.length === 0) {
                tbodyLeaders.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted);">No records yet. Complete a match to enter the Hall of Fame!</td></tr>`;
            } else {
                tbodyLeaders.innerHTML = leaders.map((l, i) => `
                    <tr>
                        <td style="font-weight:bold; color: var(--gold-bright);">#${i + 1}</td>
                        <td style="font-weight:bold;">${l.name}</td>
                        <td>${l.played}</td>
                        <td style="color:#00b894; font-weight:bold;">${l.won}</td>
                        <td style="color:#e67e22;">${l.cuts}</td>
                        <td>${l.win_rate}%</td>
                    </tr>
                `).join("");
            }

            if (recent.length === 0) {
                tbodyRecent.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted);">No matches recorded yet.</td></tr>`;
            } else {
                tbodyRecent.innerHTML = recent.map(r => `
                    <tr>
                        <td style="font-family:monospace; color:var(--gold);">${r.room_code}</td>
                        <td style="font-weight:bold; color:${r.winner_color};">${r.winner_name}</td>
                        <td>${r.human_players}P + ${r.bot_players} AI</td>
                        <td>${r.turns}</td>
                        <td>${r.cuts}</td>
                        <td style="font-size:11px; color:var(--text-muted);">${r.date.split(' ')[0]}</td>
                    </tr>
                `).join("");
            }
        } catch (e) {
            tbodyLeaders.innerHTML = `<tr><td colspan="6" style="color:#d63031;">Failed to load records from server.</td></tr>`;
        }
    }

    logMessage(text) {
        this.moveHistory.push(text);
        if (this.moveHistory.length > 40) this.moveHistory.shift();

        const li = document.createElement("li");
        li.textContent = text;
        this.activityLogEl.appendChild(li);
        this.activityLogEl.scrollTop = this.activityLogEl.scrollHeight;
    }

    /* -------------------------------------------------------------
       RENDER PLAYER NAME TAGS ABOVE EACH COIN ON THE BOARD
       ------------------------------------------------------------- */
    renderPawnNametags() {
        // Remove any stale tags
        document.querySelectorAll(".pawn-top-nametag").forEach(t => t.remove());

        this.players.forEach(p => {
            const visited = new Set();
            p.pawns.forEach(pawn => {
                if (pawn.finished || pawn.step === 0) return;
                const [r, c] = PLAYER_PATHS[p.index][pawn.step];
                const key = `${r},${c}`;
                if (visited.has(key)) return; // one tag per cell per player
                visited.add(key);

                const cluster = document.getElementById(`cluster-${r}-${c}`);
                if (!cluster) return;

                const tag = document.createElement("div");
                tag.className = "pawn-top-nametag";
                tag.style.color = p.color;
                tag.textContent = `${p.avatar} ${p.name}`;
                cluster.appendChild(tag);
            });
        });
    }

    /* -------------------------------------------------------------
       PASS-AND-PLAY: BUILD EXTRA HUMAN PLAYER NAME/AVATAR UI
       ------------------------------------------------------------- */
    buildExtraPlayersUI() {
        const container = document.getElementById("extraPlayersContainer");
        if (!container) return;

        container.innerHTML = "";

        const extraCount = this.selectedHumanCount - 1;
        if (extraCount <= 0) {
            container.classList.add("hidden");
            const ppSetup = document.getElementById("passPlaySetup");
            if (ppSetup) ppSetup.classList.add("hidden");
            return;
        }

        container.classList.remove("hidden");
        const ppSetup = document.getElementById("passPlaySetup");
        if (ppSetup) ppSetup.classList.remove("hidden");

        const header = document.createElement("div");
        header.className = "extra-players-header";
        header.textContent = "Name the other players:";
        container.appendChild(header);

        this.extraPlayerInputs = [];

        for (let i = 1; i < this.selectedHumanCount; i++) {
            const row = document.createElement("div");
            row.className = "extra-player-row";

            const colorDot = `<span style="color:${PLAYER_COLORS[i]}; font-size:18px;">●</span>`;
            const avatarOpts = DEFAULT_AVATARS.map((av, idx) =>
                `<button class="avatar-btn extra-av${idx === i ? " active" : ""}" data-avatar="${av}" title="${av}">${av}</button>`
            ).join("");

            row.innerHTML = `
                <div class="extra-player-label">${colorDot} Player ${i + 1}</div>
                <input class="extra-name-input" type="text" placeholder="Player ${i + 1}" maxlength="12" />
                <div class="extra-av-grid">${avatarOpts}</div>`;
            container.appendChild(row);

            // Track selection
            const inputData = { nameEl: null, avatarEl: null, selectedAvatar: DEFAULT_AVATARS[i] };
            this.extraPlayerInputs.push(inputData);

            setTimeout(() => {
                inputData.nameEl = row.querySelector(".extra-name-input");
                const avBtns = row.querySelectorAll(".extra-av-grid .avatar-btn");
                avBtns.forEach(btn => {
                    btn.addEventListener("click", e => {
                        avBtns.forEach(b => b.classList.remove("active"));
                        e.currentTarget.classList.add("active");
                        inputData.selectedAvatar = e.currentTarget.getAttribute("data-avatar");
                    });
                });
            }, 0);
        }
    }
}

window.addEventListener("DOMContentLoaded", () => {
    window.app = new ChowkaBaraApp();
});
