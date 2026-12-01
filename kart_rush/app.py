import os
import sqlite3
from flask import Flask, render_template, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "kart-rush-local-secret-key")
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kart_rush.db")

CARS_CATALOG = {
    "classic": {"cost": 0},
    "speedy": {"cost": 0},
    "tank": {"cost": 150},
    "drift": {"cost": 200},
    "bolt": {"cost": 300},
    "shadow": {"cost": 400},
}


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            wins INTEGER NOT NULL DEFAULT 0,
            races INTEGER NOT NULL DEFAULT 0,
            best_time_ms INTEGER,
            coins INTEGER NOT NULL DEFAULT 0,
            unlocked_cars TEXT NOT NULL DEFAULT 'classic,speedy'
        )
        """
    )
    conn.commit()
    conn.close()


init_db()


@app.route("/")
def index():
    # Nunca passa usuário logado automaticamente; conta é usada apenas na partida
    return render_template("index.html", username="")


@app.route("/api/players", methods=["GET"])
def api_players():
    conn = get_db()
    rows = conn.execute("SELECT username FROM users ORDER BY username COLLATE NOCASE ASC").fetchall()
    conn.close()
    return jsonify({"players": [r["username"] for r in rows]})


@app.route("/api/ranking", methods=["GET"])
def api_ranking():
    conn = get_db()
    rows = conn.execute(
        """
        SELECT username, wins, races, best_time_ms
        FROM users
        WHERE wins > 0 OR races > 0
        ORDER BY wins DESC, best_time_ms ASC
        LIMIT 20
        """
    ).fetchall()
    conn.close()
    ranking = [
        {
            "username": r["username"],
            "wins": r["wins"],
            "races": r["races"],
            "best_time_ms": r["best_time_ms"],
        }
        for r in rows
    ]
    return jsonify({"ranking": ranking})


@app.route("/api/match_register", methods=["POST"])
def api_match_register():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if len(username) < 2 or len(username) > 16:
        return jsonify({"ok": False, "error": "O usuário deve ter entre 2 e 16 caracteres."})
    if len(password) < 3:
        return jsonify({"ok": False, "error": "A senha deve ter pelo menos 3 caracteres."})

    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM users WHERE LOWER(username) = LOWER(?)", (username,)
    ).fetchone()
    if existing:
        conn.close()
        return jsonify({"ok": False, "error": "Esse nome de usuário já está em uso."})

    conn.execute(
        "INSERT INTO users (username, password_hash) VALUES (?, ?)",
        (username, generate_password_hash(password)),
    )
    conn.commit()
    conn.close()
    # Não cria sessão global: a conta será usada apenas na partida atual
    return jsonify({"ok": True, "username": username})


@app.route("/api/match_login", methods=["POST"])
def api_match_login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not password:
        return jsonify({"ok": False, "error": "Informe usuário e senha."})

    conn = get_db()
    user = conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (username,)
    ).fetchone()
    conn.close()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"ok": False, "error": "Usuário ou senha inválidos."})

    return jsonify({"ok": True, "username": user["username"]})


@app.route("/api/garage", methods=["GET"])
def api_garage():
    account = (request.args.get("account") or "").strip()
    if not account:
        return jsonify({"coins": 0, "unlocked": ["classic", "speedy"], "guest": True})

    conn = get_db()
    user = conn.execute(
        "SELECT coins, unlocked_cars FROM users WHERE LOWER(username) = LOWER(?)", (account,)
    ).fetchone()
    conn.close()
    if not user:
        return jsonify({"coins": 0, "unlocked": ["classic", "speedy"], "guest": True})

    unlocked = [c for c in (user["unlocked_cars"] or "classic,speedy").split(",") if c]
    return jsonify({"coins": user["coins"], "unlocked": unlocked, "guest": False})


@app.route("/api/unlock_car", methods=["POST"])
def api_unlock_car():
    data = request.get_json(silent=True) or {}
    car_id = (data.get("car_id") or "").strip()
    account = (data.get("account") or "").strip()

    if car_id not in CARS_CATALOG:
        return jsonify({"ok": False, "reason": "invalid_car"})
    if not account:
        return jsonify({"ok": False, "reason": "no_account"})

    cost = CARS_CATALOG[car_id]["cost"]
    conn = get_db()
    user = conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (account,)
    ).fetchone()
    if not user:
        conn.close()
        return jsonify({"ok": False, "reason": "user_not_found"})

    unlocked = [c for c in (user["unlocked_cars"] or "classic,speedy").split(",") if c]
    if car_id in unlocked:
        conn.close()
        return jsonify({"ok": True, "coins": user["coins"], "unlocked": unlocked})

    if user["coins"] < cost:
        coins = user["coins"]
        conn.close()
        return jsonify({"ok": False, "reason": "no_coins", "coins": coins})

    new_coins = user["coins"] - cost
    unlocked.append(car_id)
    conn.execute(
        "UPDATE users SET coins = ?, unlocked_cars = ? WHERE id = ?",
        (new_coins, ",".join(unlocked), user["id"]),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "coins": new_coins, "unlocked": unlocked})


@app.route("/api/submit_race", methods=["POST"])
def api_submit_race():
    data = request.get_json(silent=True) or {}
    if data.get("is_test"):
        return jsonify({"ranked": False, "reason": "test_mode"})

    winner_account = (data.get("winner_account") or "").strip()
    p1_account = (data.get("p1_account") or "").strip()
    p2_account = (data.get("p2_account") or "").strip()
    time_ms = data.get("time_ms")

    # Só aparece/salva no ranking se o vencedor usou uma conta válida na partida
    if not winner_account:
        return jsonify({"ranked": False, "reason": "no_match_account"})

    conn = get_db()
    winner = conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (winner_account,)
    ).fetchone()
    if not winner:
        conn.close()
        return jsonify({"ranked": False, "reason": "winner_not_registered"})

    new_wins = winner["wins"] + 1
    new_races = winner["races"] + 1
    best_time = winner["best_time_ms"]
    if isinstance(time_ms, (int, float)) and time_ms > 0:
        t_int = int(time_ms)
        if best_time is None or t_int < best_time:
            best_time = t_int

    conn.execute(
        "UPDATE users SET wins = ?, races = ?, best_time_ms = ? WHERE id = ?",
        (new_wins, new_races, best_time, winner["id"]),
    )

    # Atualiza contagem de corridas também do perdedor, caso estivesse usando conta na partida
    loser_account = p2_account if winner_account.lower() == p1_account.lower() else p1_account
    if loser_account and loser_account.lower() != winner_account.lower():
        loser = conn.execute(
            "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (loser_account,)
        ).fetchone()
        if loser:
            conn.execute(
                "UPDATE users SET races = ? WHERE id = ?",
                (loser["races"] + 1, loser["id"]),
            )

    conn.commit()
    conn.close()
    return jsonify({"ranked": True, "winner": winner["username"], "wins": new_wins})


@app.route("/api/reward_coins", methods=["POST"])
def api_reward_coins():
    data = request.get_json(silent=True) or {}
    if data.get("is_test"):
        return jsonify({"ok": False, "reason": "test_mode"})

    account = (data.get("account") or "").strip()
    won = bool(data.get("won"))
    if not account:
        return jsonify({"ok": False, "reason": "no_match_account"})

    gained = 50 if won else 15
    conn = get_db()
    user = conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (account,)
    ).fetchone()
    if not user:
        conn.close()
        return jsonify({"ok": False, "reason": "user_not_found"})

    new_coins = user["coins"] + gained
    conn.execute("UPDATE users SET coins = ? WHERE id = ?", (new_coins, user["id"]))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "gained": gained, "coins": new_coins})


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)