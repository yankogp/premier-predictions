"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { User, Session } from "@supabase/supabase-js";

type Match = {
  id: number;
  round: number;
  match_date: string;
  match_time: string | null;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  status: string;
  home_crest?: string | null;
  away_crest?: string | null;
};

type AllPrediction = {
  match_id: number;
  player_name: string;
  home_score: number;
  away_score: number;
};

type Standing = {
  player_name: string;
  points: number;
  exact: number;
  correct: number;
  total: number;
};

type LeagueRow = {
  position: number;
  team: string;
  crest?: string | null;
  played: number;
  won: number;
  draw: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
};

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">(
    "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [matches, setMatches] = useState<Match[]>([]);
  const [predictions, setPredictions] = useState<{
    [key: number]: { home: string; away: string; saved?: boolean };
  }>({});
  const [allPredictions, setAllPredictions] = useState<AllPrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [selectedRound, setSelectedRound] = useState<string>("upcoming");
  const [view, setView] = useState<"matches" | "standings" | "league">(
    "matches"
  );
  const [standingsRound, setStandingsRound] = useState<number | "all">("all");

  const [leagueTable, setLeagueTable] = useState<LeagueRow[]>([]);
  const [loadingLeague, setLoadingLeague] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      const name =
        session?.user?.user_metadata?.display_name ||
        session?.user?.email?.split("@")[0] ||
        "";
      setPlayerName(name);
      if (name) loadPredictions(name);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      const name =
        session?.user?.user_metadata?.display_name ||
        session?.user?.email?.split("@")[0] ||
        "";
      setPlayerName(name);
      if (name) loadPredictions(name);
    });

    loadMatches();
    loadAllPredictions();
    loadLeagueTable();

    return () => subscription.unsubscribe();
  }, []);

  const loadMatches = async () => {
    setLoadingMatches(true);
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .order("round", { ascending: true })
      .order("match_date", { ascending: true })
      .order("match_time", { ascending: true });

    if (error) console.error(error);
    else setMatches(data || []);
    setLoadingMatches(false);
  };

  const loadPredictions = async (name: string) => {
    const { data, error } = await supabase
      .from("predictions")
      .select("*")
      .eq("player_name", name);

    if (error) {
      console.error(error);
      return;
    }

    if (data) {
      const loaded: any = {};
      data.forEach((item: any) => {
        loaded[item.match_id] = {
          home: item.home_score.toString(),
          away: item.away_score.toString(),
          saved: true,
        };
      });
      setPredictions(loaded);
    }
  };

  const loadAllPredictions = async () => {
    let all: AllPrediction[] = [];
    let from = 0;
    const pageSize = 1000;

    while (true) {
      const { data, error } = await supabase
        .from("predictions")
        .select("match_id, player_name, home_score, away_score")
        .order("player_name")
        .range(from, from + pageSize - 1);

      if (error) {
        console.error(error);
        break;
      }

      if (!data || data.length === 0) break;

      all = all.concat(data);
      from += pageSize;

      if (data.length < pageSize) break;
    }

    setAllPredictions(all);
  };

  const loadLeagueTable = async () => {
    setLoadingLeague(true);
    try {
      const res = await fetch("/api/league-table");
      const data = await res.json();
      setLeagueTable(data.table || []);
    } catch (e) {
      console.error(e);
    }
    setLoadingLeague(false);
  };

  const handleRegister = async () => {
    setAuthError("");
    if (!email || !password || !displayName.trim()) {
      setAuthError("Моля, попълни всички полета.");
      return;
    }
    if (password.length < 6) {
      setAuthError("Паролата трябва да е поне 6 символа.");
      return;
    }

    setAuthLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName.trim(),
        },
      },
    });
    setAuthLoading(false);

    if (error) {
      setAuthError(error.message);
      return;
    }

    if (data.user && !data.session) {
      alert(
        "Регистрацията е успешна! Провери имейла си и кликни на линка за потвърждение, после влез."
      );
      setAuthMode("login");
      return;
    }

    if (data.user) {
      setPlayerName(displayName.trim());
      loadPredictions(displayName.trim());
    }
  };

  const handleLogin = async () => {
    setAuthError("");
    if (!email || !password) {
      setAuthError("Моля, попълни имейл и парола.");
      return;
    }

    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setAuthLoading(false);

    if (error) {
      setAuthError(error.message);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError("");
    if (!email) {
      setAuthError("Моля, въведи имейла си.");
      return;
    }

    setAuthLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setAuthLoading(false);

    if (error) {
      setAuthError(error.message);
      return;
    }

    alert(
      "Изпратихме линк за нова парола на имейла ти. Провери и Spam папката."
    );
    setAuthMode("login");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPlayerName("");
    setPredictions({});
    setEmail("");
    setPassword("");
    setDisplayName("");
  };

  const handlePredictionChange = (
    matchId: number,
    team: "home" | "away",
    value: string
  ) => {
    setPredictions((prev) => ({
      ...prev,
      [matchId]: {
        ...prev[matchId],
        [team]: value,
        saved: false,
      },
    }));
  };

  const canEditPrediction = (match: Match) => {
    if (match.home_score !== null && match.away_score !== null) return false;

    const time = match.match_time || "15:00";
    const matchDateTime = new Date(`${match.match_date}T${time}:00`);
    const lockTime = new Date(matchDateTime.getTime() - 60 * 60 * 1000);

    return new Date() < lockTime;
  };

  const savePrediction = async (matchId: number) => {
    const pred = predictions[matchId];
    if (!pred?.home || !pred?.away) {
      alert("Моля, въведи резултат и за двата отбора!");
      return;
    }
    if (!playerName) {
      alert("Трябва да си влязъл в профила си!");
      return;
    }

    const match = matches.find((m) => m.id === matchId);
    if (match && !canEditPrediction(match)) {
      alert("Прогнозите за този мач вече са затворени.");
      return;
    }

    setLoading(true);

    const { data: existing } = await supabase
      .from("predictions")
      .select("id")
      .eq("player_name", playerName)
      .eq("match_id", matchId)
      .single();

    let error;
    if (existing) {
      const { error: updateError } = await supabase
        .from("predictions")
        .update({
          home_score: parseInt(pred.home),
          away_score: parseInt(pred.away),
        })
        .eq("id", existing.id);
      error = updateError;
    } else {
      const { error: insertError } = await supabase.from("predictions").insert({
        match_id: matchId,
        player_name: playerName,
        home_score: parseInt(pred.home),
        away_score: parseInt(pred.away),
      });
      error = insertError;
    }

    setLoading(false);

    if (error) {
      alert("Грешка при запазване: " + error.message);
      return;
    }

    setPredictions((prev) => ({
      ...prev,
      [matchId]: { ...prev[matchId], saved: true },
    }));
    loadAllPredictions();
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("bg-BG", {
      day: "numeric",
      month: "short",
    });
  };

  const calculateStandings = (upToRound?: number): Standing[] => {
    const finishedMatches = matches.filter((m) => {
      if (m.home_score == null || m.away_score == null) return false;
      if (upToRound != null && m.round > upToRound) return false;
      return true;
    });

    const playerStats: Record<
      string,
      { points: number; exact: number; correct: number; total: number }
    > = {};

    allPredictions.forEach((pred) => {
      const match = finishedMatches.find((m) => m.id === pred.match_id);
      if (!match) return;

      if (!playerStats[pred.player_name]) {
        playerStats[pred.player_name] = {
          points: 0,
          exact: 0,
          correct: 0,
          total: 0,
        };
      }

      const stats = playerStats[pred.player_name];
      stats.total += 1;

      const actualHome = Number(match.home_score);
      const actualAway = Number(match.away_score);
      const predHome = Number(pred.home_score);
      const predAway = Number(pred.away_score);

      if (predHome === actualHome && predAway === actualAway) {
        stats.points += 5;
        stats.exact += 1;
        return;
      }

      const actualResult =
        actualHome > actualAway ? "H" : actualHome < actualAway ? "A" : "D";
      const predResult =
        predHome > predAway ? "H" : predHome < predAway ? "A" : "D";

      if (actualResult === predResult) {
        stats.points += 3;
        stats.correct += 1;
      }
    });

    return Object.entries(playerStats)
      .map(([player_name, stats]) => ({ player_name, ...stats }))
      .sort((a, b) => b.points - a.points || b.exact - a.exact);
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const allRounds = Array.from(new Set(matches.map((m) => m.round))).sort(
    (a, b) => a - b
  );

  let filteredMatches = matches;
  if (selectedRound === "upcoming") {
    filteredMatches = matches.filter((m) => {
      const d = new Date(m.match_date);
      d.setHours(0, 0, 0, 0);
      return d >= today;
    });
  } else if (selectedRound !== "all") {
    filteredMatches = matches.filter(
      (m) => m.round === parseInt(selectedRound)
    );
  }

  const matchesByRound = filteredMatches.reduce((acc, match) => {
    if (!acc[match.round]) acc[match.round] = [];
    acc[match.round].push(match);
    return acc;
  }, {} as Record<number, Match[]>);

  const rounds = Object.keys(matchesByRound)
    .map(Number)
    .sort((a, b) => a - b);

  const getPredictionsForMatch = (matchId: number) =>
    allPredictions.filter((p) => p.match_id === matchId);

  const standings = calculateStandings(
    standingsRound === "all" ? undefined : standingsRound
  );

  const finishedMatches = matches.filter(
    (m) => m.home_score !== null && m.away_score !== null
  );

  // ===== ЛОГИН / РЕГИСТРАЦИЯ / ЗАБРАВЕНА ПАРОЛА =====
  if (!session || !user) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-900 via-indigo-900 to-purple-900 flex items-center justify-center px-4">
        <div className="bg-white/95 backdrop-blur p-8 rounded-2xl shadow-2xl max-w-md w-full">
          <h1 className="text-3xl font-bold text-gray-900 mb-1 text-center">
            Premier League
          </h1>
          <p className="text-gray-600 mb-6 text-center">Predictions 2026/27</p>

          {authMode !== "forgot" && (
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                  authMode === "login"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                Вход
              </button>
              <button
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                  authMode === "register"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                Регистрация
              </button>
            </div>
          )}

          {authMode === "forgot" && (
            <button
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className="text-sm text-blue-600 hover:underline mb-4"
            >
              ← Назад към вход
            </button>
          )}

          {authMode === "register" && (
            <input
              type="text"
              placeholder="Име (ще се вижда в класирането)"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 mb-3 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              style={{ color: "#111827", WebkitTextFillColor: "#111827" }}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          )}

          <input
            type="email"
            placeholder="Имейл"
            className="w-full border border-gray-300 rounded-xl px-4 py-3 mb-3 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            style={{ color: "#111827", WebkitTextFillColor: "#111827" }}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {authMode !== "forgot" && (
            <input
              type="password"
              placeholder="Парола (мин. 6 символа)"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 mb-4 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              style={{ color: "#111827", WebkitTextFillColor: "#111827" }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" &&
                (authMode === "login" ? handleLogin() : handleRegister())
              }
            />
          )}

          {authError && (
            <p className="text-red-600 text-sm mb-4">{authError}</p>
          )}

          {authMode === "login" && (
            <button
              onClick={handleLogin}
              disabled={authLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {authLoading ? "Влизане..." : "Влез"}
            </button>
          )}

          {authMode === "register" && (
            <button
              onClick={handleRegister}
              disabled={authLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {authLoading ? "Регистрация..." : "Регистрирай се"}
            </button>
          )}

          {authMode === "forgot" && (
            <button
              onClick={handleForgotPassword}
              disabled={authLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {authLoading ? "Изпращане..." : "Изпрати линк за нова парола"}
            </button>
          )}

          {authMode === "login" && (
            <button
              onClick={() => {
                setAuthMode("forgot");
                setAuthError("");
              }}
              className="w-full mt-3 text-sm text-blue-600 hover:underline"
            >
              Забравена парола?
            </button>
          )}
        </div>
      </main>
    );
  }

  // ===== ОСНОВЕН ИНТЕРФЕЙС =====
  return (
    <div className="min-h-screen bg-zinc-50 pb-12 relative overflow-hidden">
      <div className="absolute inset-0 bg-[url('/pl-logo.png')] bg-center bg-no-repeat opacity-10 pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 pt-8 relative">
        <header className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Premier League Predictions
            </h1>
            <p className="text-gray-500 text-sm">Сезон 2026/27</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-700">{playerName}</span>
            <button
              onClick={handleLogout}
              className="text-sm bg-gray-200 hover:bg-gray-300 px-3 py-1.5 rounded-lg"
            >
              Изход
            </button>
          </div>
        </header>

        <div className="flex justify-center gap-2 mb-8">
          <button
            onClick={() => setView("matches")}
            className={`px-5 py-2 rounded-xl text-sm font-medium ${
              view === "matches"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-200"
            }`}
          >
            Мачове
          </button>
          <button
            onClick={() => setView("standings")}
            className={`px-5 py-2 rounded-xl text-sm font-medium ${
              view === "standings"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-200"
            }`}
          >
            Класиране
          </button>
          <button
            onClick={() => setView("league")}
            className={`px-5 py-2 rounded-xl text-sm font-medium ${
              view === "league"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-200"
            }`}
          >
            Висша лига
          </button>
        </div>

        {view === "matches" && (
          <>
            <div className="flex justify-center mb-8">
              <select
                value={selectedRound}
                onChange={(e) => setSelectedRound(e.target.value)}
                className="bg-white border border-gray-300 rounded-xl px-6 py-3 text-lg text-gray-900"
              >
                <option value="upcoming">Предстоящи кръгове</option>
                <option value="all">Всички кръгове</option>
                {allRounds.map((r) => (
                  <option key={r} value={r}>
                    Кръг {r}
                  </option>
                ))}
              </select>
            </div>

            {loadingMatches ? (
              <p className="text-center text-gray-500">Зареждане на мачове...</p>
            ) : (
              <div className="space-y-10">
                {rounds.map((round) => (
                  <div key={round}>
                    <h2 className="text-xl font-bold text-gray-800 mb-4">
                      Кръг {round}
                    </h2>
                    <div className="space-y-6">
                      {matchesByRound[round].map((match) => {
                        const pred = predictions[match.id];
                        const editable = canEditPrediction(match);
                        const matchPreds = getPredictionsForMatch(match.id);

                        return (
                          <div
                            key={match.id}
                            className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 sm:p-8"
                          >
                            <div className="flex items-center justify-between gap-2 sm:gap-4 mb-4">
                              <div className="flex-1 flex flex-col items-center text-center min-w-0">
                                <div className="font-semibold text-sm sm:text-base text-gray-900 leading-tight mb-2">
                                  {match.home_team}
                                </div>
                                {match.home_crest && (
                                  <img
                                    src={match.home_crest}
                                    alt=""
                                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
                                  />
                                )}
                              </div>

                              <div className="flex items-center justify-center gap-2 sm:gap-3 flex-shrink-0">
                                <input
                                  type="number"
                                  min="0"
                                  max="15"
                                  placeholder="0"
                                  disabled={!editable || loading}
                                  className="w-12 h-12 sm:w-14 sm:h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-xl text-gray-900 bg-white focus:border-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                                  value={pred?.home ?? ""}
                                  onChange={(e) =>
                                    handlePredictionChange(
                                      match.id,
                                      "home",
                                      e.target.value
                                    )
                                  }
                                />
                                <span className="text-2xl font-bold text-gray-300">
                                  :
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  max="15"
                                  placeholder="0"
                                  disabled={!editable || loading}
                                  className="w-12 h-12 sm:w-14 sm:h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-xl text-gray-900 bg-white focus:border-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                                  value={pred?.away ?? ""}
                                  onChange={(e) =>
                                    handlePredictionChange(
                                      match.id,
                                      "away",
                                      e.target.value
                                    )
                                  }
                                />
                              </div>

                              <div className="flex-1 flex flex-col items-center text-center min-w-0">
                                <div className="font-semibold text-sm sm:text-base text-gray-900 leading-tight mb-2">
                                  {match.away_team}
                                </div>
                                {match.away_crest && (
                                  <img
                                    src={match.away_crest}
                                    alt=""
                                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
                                  />
                                )}
                              </div>
                            </div>

                            <div className="text-center text-xs text-gray-500 mt-2">
                              {formatDate(match.match_date)} • {match.match_time}
                            </div>

                            {match.home_score !== null &&
                              match.away_score !== null && (
                                <div className="text-center text-sm font-semibold text-gray-800 mt-2">
                                  Резултат: {match.home_score} – {match.away_score}
                                </div>
                              )}

                            {editable && (
                              <button
                                onClick={() => savePrediction(match.id)}
                                disabled={loading}
                                className="mt-4 w-full bg-blue-600 text-white py-2 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                              >
                                {loading ? "Запазване..." : "Запази"}
                              </button>
                            )}

                            {matchPreds.length > 0 && (
                              <div className="mt-5 pt-4 border-t border-gray-100">
                                <p className="text-xs text-gray-500 mb-2 text-center">
                                  Прогнози на играчите
                                </p>
                                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
                                  {matchPreds.map((p, i) => (
                                    <span key={i} className="text-gray-800">
                                      {p.player_name}: {p.home_score} –{" "}
                                      {p.away_score}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {view === "standings" && (
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-2xl font-bold text-center mb-2">Класиране</h2>
            <p className="text-center text-sm text-gray-500 mb-4">
              5 т. за точен резултат • 3 т. за правилен изход
            </p>

            <div className="flex justify-center mb-6">
              <select
                value={standingsRound}
                onChange={(e) =>
                  setStandingsRound(
                    e.target.value === "all" ? "all" : parseInt(e.target.value)
                  )
                }
                className="bg-white border border-gray-300 rounded-xl px-6 py-3 text-gray-900"
              >
                <option value="all">Общо (всички кръгове)</option>
                {allRounds
                  .filter((r) =>
                    matches.some(
                      (m) =>
                        m.round === r &&
                        m.home_score != null &&
                        m.away_score != null
                    )
                  )
                  .map((r) => (
                    <option key={r} value={r}>
                      След кръг {r}
                    </option>
                  ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="pb-3">#</th>
                    <th className="pb-3">Играч</th>
                    <th className="pb-3 text-center">Тчн</th>
                    <th className="pb-3 text-center">Изх</th>
                    <th className="pb-3 text-right">Точки</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((s, i) => (
                    <tr key={s.player_name} className="border-b last:border-0">
                      <td className="py-3 text-gray-500">{i + 1}</td>
                      <td className="py-3 font-medium text-gray-900">
                        {s.player_name}
                        {s.player_name === playerName && (
                          <span className="text-blue-600 text-xs ml-1">(ти)</span>
                        )}
                      </td>
                      <td className="py-3 text-center text-gray-900">{s.exact}</td>
                      <td className="py-3 text-center text-gray-900">{s.correct}</td>
                      <td className="py-3 text-right font-bold text-gray-900">
                        {s.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {view === "league" && (
          <div>
            <h2 className="text-2xl font-bold text-center mb-6">
              Premier League
            </h2>
            {loadingLeague ? (
              <p className="text-center text-gray-500">Зареждане...</p>
            ) : (
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-3 text-left">#</th>
                        <th className="px-3 py-3 text-left">Отбор</th>
                        <th className="px-2 py-3 text-center">И</th>
                        <th className="px-2 py-3 text-center">П</th>
                        <th className="px-2 py-3 text-center">Р</th>
                        <th className="px-2 py-3 text-center">З</th>
                        <th className="px-2 py-3 text-center">ГР</th>
                        <th className="px-3 py-3 text-center">Т</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leagueTable.map((row) => (
                        <tr key={row.position} className="border-t">
                          <td className="px-3 py-3 text-gray-500">
                            {row.position}
                          </td>
                          <td className="px-3 py-3 font-medium text-gray-900 flex items-center gap-2">
                            {row.crest && (
                              <img
                                src={row.crest}
                                alt=""
                                className="w-6 h-6 object-contain"
                              />
                            )}
                            {row.team}
                          </td>
                          <td className="px-2 py-3 text-center text-gray-900">
                            {row.played}
                          </td>
                          <td className="px-2 py-3 text-center text-gray-900">
                            {row.won}
                          </td>
                          <td className="px-2 py-3 text-center text-gray-900">
                            {row.draw}
                          </td>
                          <td className="px-2 py-3 text-center text-gray-900">
                            {row.lost}
                          </td>
                          <td className="px-2 py-3 text-center text-gray-900">
                            {row.gd}
                          </td>
                          <td className="px-3 py-3 text-center font-bold text-gray-900">
                            {row.points}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <h3 className="text-xl font-bold mt-10 mb-4">Резултати</h3>
            <div className="space-y-3">
              {finishedMatches
                .slice()
                .reverse()
                .map((m) => (
                  <div
                    key={m.id}
                    className="bg-white rounded-2xl p-4 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      {m.home_crest && (
                        <img
                          src={m.home_crest}
                          alt=""
                          className="w-6 h-6 object-contain"
                        />
                      )}
                      <span className="font-medium">{m.home_team}</span>
                    </div>
                    <div className="font-bold px-4">
                      {m.home_score} – {m.away_score}
                    </div>
                    <div className="flex items-center gap-2 flex-1 justify-end">
                      <span className="font-medium">{m.away_team}</span>
                      {m.away_crest && (
                        <img
                          src={m.away_crest}
                          alt=""
                          className="w-6 h-6 object-contain"
                        />
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
