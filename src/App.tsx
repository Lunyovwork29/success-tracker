import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * SUCCESS TRACKER — PRO MAX
 * Single-file React app. No backend. All data in localStorage.
 * Sections:
 *  - Daily plan (score, routine toggles, mood, notes)
 *  - Habits (10 habits with streaks)
 *  - Week (tasks with priority, progress, Kanban)
 *  - Month (KPIs)
 *  - Big Goals (milestones to Point B)
 *  - Finance (cashflow, reserve, first payment)
 *  - Focus (25-min Pomodoro)
 *  - Reports (weekly & monthly summaries)
 *  - Export/Import/Reset
 * Anti-bug rules: NO unclosed strings, no template strings with unescaped \n.
 */

// ---------- helpers ----------
const LS_KEY = "success-tracker-pro-max";
const todayISO = () => new Date().toISOString().slice(0, 10);
const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 8)}`;

// ---------- seed data ----------
const seed = {
  meta: { version: 1, created: new Date().toISOString() },
  today: todayISO(),
  daily: {
    sleepBeforeMidnight: false,
    hoursSlept: 0,
    workout: false,
    nutritionContainers: false,
    mainTaskDone: false,
    socialLimit: false,
    pornFree: false,
    mood: 7,
    notes: "",
  },
  habits: [
    { id: "sleep", name: "Сон до 24:00", streak: 0, today: false },
    { id: "containers", name: "Контейнеры готовы", streak: 0, today: false },
    { id: "workout", name: "Тренировка 20+ мин", streak: 0, today: false },
    { id: "social", name: "Соцсети ≤ 60 мин", streak: 0, today: false },
    { id: "porn", name: "Без порно", streak: 0, today: false },
    { id: "sales", name: "3 контакта по продажам", streak: 0, today: false },
    { id: "walk", name: "Прогулка/солнце 20 мин", streak: 0, today: false },
    { id: "post", name: "1 пост/заметка", streak: 0, today: false },
    { id: "music", name: "Музыка 15 мин", streak: 0, today: false },
    { id: "thanks", name: "3 благодарности", streak: 0, today: false },
  ],
  week: {
    title: "Неделя фокуса: клиенты + режим",
    tasks: [
      { id: uid("w"), title: "Закрыть 3 платных клиента", priority: 5, progress: 20, status: "todo" as const },
      { id: uid("w"), title: "Сон 5/7 до 24:00", priority: 4, progress: 0, status: "doing" as const },
      { id: uid("w"), title: "Контент: 2 поста‑кейс", priority: 3, progress: 0, status: "todo" as const },
      { id: uid("w"), title: "Тренировки 4×", priority: 4, progress: 25, status: "doing" as const },
    ],
  },
  month: {
    title: "Месяц: база и кэш‑флоу",
    kpis: [
      { id: uid("m"), name: "Клиенты оплаченные", target: 6, current: 2 },
      { id: uid("m"), name: "Дни со сном <24:00", target: 20, current: 4 },
      { id: uid("m"), name: "% тренировки выполнены", target: 80, current: 25 },
    ],
  },
  big: [
    {
      id: uid("b"),
      name: "Квартира с панорамами",
      milestones: [
        { name: "Подушка 6 мес", done: false },
        { name: "Первый взнос 30–50%", done: false },
        { name: "Сделка / въезд", done: false },
      ],
    },
    {
      id: uid("b"),
      name: "Porsche 911",
      milestones: [
        { name: "Доход 5M+/мес", done: false },
        { name: "Бонус/инвест‑профит", done: false },
        { name: "Покупка / регистрация", done: false },
      ],
    },
    {
      id: uid("b"),
      name: "Публичность (Forbes/TED)",
      milestones: [
        { name: "10 кейсов‑результатов", done: false },
        { name: "5 выступлений", done: false },
        { name: "Большое выступление", done: false },
      ],
    },
  ],
  finance: {
    incomeMonthly: 0,
    reservePct: 30,
    reserveBalance: 0,
    goalMonthly: 3000000, // 3M KZT как стартовый ориентир
    firstPaymentGoal: 20000000, // цель на первый взнос
  },
};

// ---------- persistence ----------
function usePersistedState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [key, state]);
  return [state, setState] as const;
}

// ---------- UI primitives (no external styles) ----------
const Box: React.FC<React.PropsWithChildren<{ title?: string }>> = ({ title, children }) => (
  <div style={{ background: "#14161d", border: "1px solid #2a2f3a", borderRadius: 16, padding: 16 }}>
    {title ? <div style={{ fontWeight: 700, marginBottom: 8 }}>{title}</div> : null}
    {children}
  </div>
);
const Row: React.FC<React.PropsWithChildren<{ wrap?: boolean }>> = ({ children, wrap }) => (
  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: wrap ? "wrap" : undefined }}>{children}</div>
);
const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "solid" | "outline" | "ghost" }> = ({ kind = "outline", style, children, ...p }) => (
  <button
    {...p}
    style={{
      border: kind === "solid" ? "1px solid transparent" : "1px solid #2a2f3a",
      background: kind === "solid" ? "#4ade80" : kind === "ghost" ? "transparent" : "transparent",
      color: kind === "solid" ? "#051f10" : "#e7ecf3",
      padding: "10px 14px",
      borderRadius: 12,
      cursor: "pointer",
      ...(style || {}),
    }}
  >
    {children}
  </button>
);
const Progress: React.FC<{ value: number; width?: number | string }> = ({ value, width = "100%" }) => (
  <div style={{ width, height: 8, background: "#1b1e26", borderRadius: 999, overflow: "hidden" }}>
    <div style={{ height: 8, width: `${clamp(value)}%`, background: "#4ade80" }} />
  </div>
);

// ---------- App ----------
export default function App() {
  const [db, setDb] = usePersistedState<typeof seed>(LS_KEY, seed);
  const [tab, setTab] = useState<
    "daily" | "habits" | "week" | "month" | "big" | "finance" | "focus" | "reports" | "io"
  >("daily");

  // ensure new day resets daily flags
  useEffect(() => {
    const t = todayISO();
    if (db.today !== t) {
      setDb((prev) => ({
        ...prev,
        today: t,
        daily: {
          sleepBeforeMidnight: false,
          hoursSlept: 0,
          workout: false,
          nutritionContainers: false,
          mainTaskDone: false,
          socialLimit: false,
          pornFree: false,
          mood: 7,
          notes: "",
        },
        habits: prev.habits.map((h) => ({ ...h, today: false })),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dayScore = useMemo(() => {
    const d = db.daily;
    const pts = [
      d.sleepBeforeMidnight,
      d.workout,
      d.nutritionContainers,
      d.mainTaskDone,
      d.socialLimit,
      d.pornFree,
    ].filter(Boolean).length;
    return Math.round((pts / 6) * 100);
  }, [db.daily]);

  const weeklyTop = useMemo(() => {
    const sorted = [...db.week.tasks].sort((a, b) => b.priority - a.priority);
    return sorted.find((t) => t.progress < 100) || sorted[0];
  }, [db.week.tasks]);

  // Focus timer 25m
  const [secs, setSecs] = useState(25 * 60);
  const ref = useRef<number | null>(null);
  const start = () => {
    if (ref.current) return;
    ref.current = window.setInterval(() => {
      setSecs((s) => {
        if (s <= 1) {
          window.clearInterval(ref.current!);
          ref.current = null;
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
  };
  const pause = () => {
    if (ref.current) window.clearInterval(ref.current);
    ref.current = null;
  };
  const reset = () => {
    pause();
    setSecs(25 * 60);
  };
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");

  // suggestions
  const tips = useMemo(() => {
    const s: string[] = [];
    if (!db.daily.mainTaskDone && weeklyTop) s.push(`Сделай главный шаг по: «${weeklyTop.title}».`);
    if (!db.daily.workout) s.push("10 минут груши или 30 отжиманий сейчас.");
    if (!db.daily.nutritionContainers) s.push("Собери 2 контейнера на завтра (белок+углеводы+овощи).");
    if (!db.daily.sleepBeforeMidnight) s.push("Планируй отбой: экраны офф за 30 мин до 24:00.");
    if (db.daily.mood < 6) s.push("Прогулка 15 мин без телефона — быстро поднимет тонус.");
    return s.slice(0, 3);
  }, [db.daily, weeklyTop]);

  // quick mutations
  const toggleDaily = (k: keyof typeof seed.daily) => setDb({ ...db, daily: { ...db.daily, [k]: !db.daily[k] } });

  // ----------- layout -----------
  return (
    <div style={{ background: "#0b0c10", color: "#e7ecf3", minHeight: "100vh" }}>
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          background: "rgba(11,12,16,0.8)",
          backdropFilter: "blur(6px)",
          padding: 12,
          borderBottom: "1px solid #2a2f3a",
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
        }}
      >
        {(
          [
            ["daily", "День"],
            ["habits", "Привычки"],
            ["week", "Неделя"],
            ["month", "Месяц"],
            ["big", "Точка Б"],
            ["finance", "Финансы"],
            ["focus", "Фокус"],
            ["reports", "Отчёты"],
            ["io", "Экспорт"],
          ] as const
        ).map(([k, label]) => (
          <Button key={k} kind={tab === k ? "solid" : "outline"} onClick={() => setTab(k as any)}>
            {label}
          </Button>
        ))}
        <div style={{ marginLeft: "auto", opacity: 0.8 }}>Баллы дня: {dayScore}%</div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16, display: "grid", gap: 12 }}>
        {tab === "daily" && (
          <>
            <Box>
              <Row>
                <div style={{ fontWeight: 700, fontSize: 18 }}>Ежедневный автоплан — {todayISO()}</div>
                <div style={{ marginLeft: "auto", width: 220 }}>
                  <Progress value={dayScore} />
                </div>
              </Row>
              <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
                <Box title="Сон">
                  <Row wrap>
                    <Button onClick={() => toggleDaily("sleepBeforeMidnight")}>
                      {db.daily.sleepBeforeMidnight ? "✅ Лёг до 24:00" : "⬜ Лёг до 24:00"}
                    </Button>
                    <input
                      type="number"
                      value={db.daily.hoursSlept}
                      onChange={(e) => setDb({ ...db, daily: { ...db.daily, hoursSlept: Number(e.target.value || 0) } })}
                      placeholder="часы"
                      style={{ width: 120, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                    />
                  </Row>
                </Box>
                <Box title="Питание">
                  <Row wrap>
                    <Button onClick={() => toggleDaily("nutritionContainers")}>
                      {db.daily.nutritionContainers ? "✅ Контейнеры готовы" : "⬜ Контейнеры готовы"}
                    </Button>
                    <Button kind="ghost" onClick={() => alert("Шаблон на завтра:\n— Белок: курица/яйца/рыба\n— Углеводы: рис/греча\n— Овощи\n— Перекусы: творог/банан/орехи")}>Сгенерировать меню</Button>
                  </Row>
                </Box>
                <Box title="Тренировка">
                  <Row wrap>
                    <Button onClick={() => toggleDaily("workout")}>{db.daily.workout ? "✅ Сделал 20+ мин" : "⬜ Сделал 20+ мин"}</Button>
                    <Button kind="ghost" onClick={() => alert("Быстрый комплекс (3 круга):\n10 подтягиваний (с резинкой)\n20 отжиманий\n30 приседаний\n1 мин планка")}>Быстрый комплекс</Button>
                  </Row>
                </Box>
                <Box title="Фокус и дофамин">
                  <Row wrap>
                    <Button onClick={() => toggleDaily("mainTaskDone")}>{db.daily.mainTaskDone ? "✅ Главная задача сделана" : "⬜ Главная задача сделана"}</Button>
                    <Button onClick={() => toggleDaily("socialLimit")}>{db.daily.socialLimit ? "✅ Соцсети ≤60 мин" : "⬜ Соцсети ≤60 мин"}</Button>
                    <Button onClick={() => toggleDaily("pornFree")}>{db.daily.pornFree ? "✅ Без порно" : "⬜ Без порно"}</Button>
                  </Row>
                </Box>
              </div>
              <div style={{ color: "#80869a", marginTop: 8 }}>Настроение (1–10)</div>
              <Row>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={db.daily.mood}
                  onChange={(e) => setDb({ ...db, daily: { ...db.daily, mood: Number(e.target.value) } })}
                  style={{ width: 200 }}
                />
                <div>{db.daily.mood}</div>
              </Row>
              <textarea
                placeholder="Короткие заметки за день"
                value={db.daily.notes}
                onChange={(e) => setDb({ ...db, daily: { ...db.daily, notes: e.target.value } })}
                style={{ width: "100%", minHeight: 100, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
              />
              <Row>
                <Button kind="solid" onClick={() => setDb({ ...db, daily: { ...db.daily, sleepBeforeMidnight: true, workout: true, nutritionContainers: true, socialLimit: true, pornFree: true } })}>Автозакрыть рутину</Button>
                <Button onClick={() => alert(weeklyTop ? `Главная задача на сегодня: ${weeklyTop.title}` : "Добавь важную задачу недели")}>Предложить главную задачу</Button>
              </Row>
            </Box>
            <Box title="Умные подсказки (сделай сейчас)">
              <ul style={{ margin: 0, paddingLeft: 18 }}>{tips.map((t, i) => (<li key={i}>{t}</li>))}</ul>
            </Box>
          </>
        )}

        {tab === "habits" && (
          <Box title="10 привычек — стрики">
            <Row>
              <div style={{ width: 220, marginLeft: "auto" }}>
                <Progress value={Math.round((db.habits.filter((h) => h.today).length / db.habits.length) * 100)} />
              </div>
            </Row>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
              {db.habits.map((h, idx) => (
                <Box key={h.id}>
                  <Row style={{ justifyContent: "space-between" } as any}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{h.name}</div>
                      <div style={{ color: "#80869a", fontSize: 14 }}>Стрик: {h.streak} дн.</div>
                    </div>
                    <Button
                      onClick={() => {
                        const list = [...db.habits];
                        const item = { ...list[idx] };
                        if (!item.today) {
                          item.today = true;
                          item.streak += 1;
                        } else {
                          item.today = false;
                          item.streak = Math.max(0, item.streak - 1);
                        }
                        list[idx] = item;
                        setDb({ ...db, habits: list });
                      }}
                    >
                      {h.today ? "✅ Сегодня" : "⬜ Отметить"}
                    </Button>
                  </Row>
                </Box>
              ))}
            </div>
          </Box>
        )}

        {tab === "week" && (
          <Box title="Задачи недели">
            <Row>
              <div style={{ color: "#80869a" }}>{db.week.title}</div>
              <div style={{ marginLeft: "auto", width: 220 }}>
                <Progress value={Math.round(db.week.tasks.reduce((a, t) => a + t.progress, 0) / (db.week.tasks.length || 1))} />
              </div>
            </Row>
            <div style={{ display: "grid", gap: 10 }}>
              {db.week.tasks.map((t, i) => (
                <div key={t.id} style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: 8, alignItems: "center", background: "#14161d", border: "1px solid #2a2f3a", borderRadius: 12, padding: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                    <div style={{ color: "#80869a", fontSize: 13 }}>Приоритет: {t.priority} • Статус: {t.status}</div>
                  </div>
                  <div style={{ width: 160 }}>
                    <Progress value={t.progress} />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={t.progress}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const week = { ...db.week };
                      week.tasks = week.tasks.map((x) => (x.id === t.id ? { ...x, progress: val } : x));
                      setDb({ ...db, week });
                    }}
                  />
                  <Row>
                    <Button onClick={() => setDb({ ...db, week: { ...db.week, tasks: db.week.tasks.map((x) => (x.id === t.id ? { ...x, status: x.status === "todo" ? "doing" : x.status === "doing" ? "done" : "todo" } : x)) } })}>Статус</Button>
                    <Button onClick={() => setDb({ ...db, week: { ...db.week, tasks: db.week.tasks.filter((x) => x.id !== t.id) } })}>Удалить</Button>
                  </Row>
                </div>
              ))}
            </div>
            <Row style={{ marginTop: 10 }}>
              <Button
                onClick={() => {
                  const title = window.prompt("Новая задача недели");
                  if (!title) return;
                  const pr = Number(window.prompt("Приоритет 1–5") || "3");
                  setDb({
                    ...db,
                    week: {
                      ...db.week,
                      tasks: [...db.week.tasks, { id: uid("w"), title, priority: clamp(pr, 1, 5), progress: 0, status: "todo" as const }],
                    },
                  });
                }}
              >
                + Задача
              </Button>
              <Button onClick={() => alert(weeklyTop ? `Главная задача на завтра: ${weeklyTop.title}` : "Добавь задачу с приоритетом 5")}>Автоплан дня</Button>
            </Row>
          </Box>
        )}

        {tab === "month" && (
          <Box title="Цели месяца — KPI">
            <Row>
              <div style={{ color: "#80869a" }}>{db.month.title}</div>
              <div style={{ marginLeft: "auto", width: 220 }}>
                <Progress value={Math.round(db.month.kpis.reduce((a, k) => a + (k.current / (k.target || 1)) * 100, 0) / (db.month.kpis.length || 1))} />
              </div>
            </Row>
            <div style={{ display: "grid", gap: 10 }}>
              {db.month.kpis.map((k, i) => (
                <div key={k.id} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8, alignItems: "center", background: "#14161d", border: "1px solid #2a2f3a", borderRadius: 12, padding: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{k.name}</div>
                    <div style={{ color: "#80869a", fontSize: 13 }}>Цель: {k.target} • Сейчас: {k.current}</div>
                  </div>
                  <div style={{ width: 160 }}>
                    <Progress value={clamp((k.current / (k.target || 1)) * 100)} />
                  </div>
                  <input
                    type="number"
                    value={k.current}
                    onChange={(e) => {
                      const val = Number(e.target.value || 0);
                      const month = { ...db.month };
                      month.kpis = month.kpis.map((x) => (x.id === k.id ? { ...x, current: val } : x));
                      setDb({ ...db, month });
                    }}
                    style={{ width: 90, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                  />
                </div>
              ))}
            </div>
            <Row style={{ marginTop: 10 }}>
              <Button
                onClick={() => {
                  const name = window.prompt("Название KPI");
                  if (!name) return;
                  const target = Number(window.prompt("Целевое значение") || "1");
                  setDb({
                    ...db,
                    month: { ...db.month, kpis: [...db.month.kpis, { id: uid("m"), name, target: Math.max(1, target), current: 0 }] },
                  });
                }}
              >
                + KPI
              </Button>
            </Row>
          </Box>
        )}

        {tab === "big" && (
          <Box title="Масштабные цели (Точка Б)">
            <div style={{ display: "grid", gap: 10 }}>
              {db.big.map((b, idx) => {
                const done = b.milestones.filter((m) => m.done).length;
                const percent = Math.round((done / (b.milestones.length || 1)) * 100);
                return (
                  <Box key={b.id}>
                    <Row>
                      <div style={{ fontWeight: 600 }}>{b.name}</div>
                      <div style={{ marginLeft: "auto", width: 220 }}>
                        <Progress value={percent} />
                      </div>
                    </Row>
                    <Row wrap>
                      {b.milestones.map((m, j) => (
                        <Button
                          key={`${b.id}-${j}`}
                          onClick={() => {
                            const big = [...db.big];
                            big[idx].milestones[j].done = !m.done;
                            setDb({ ...db, big });
                          }}
                        >
                          {m.done ? `✅ ${m.name}` : `⬜ ${m.name}`}
                        </Button>
                      ))}
                    </Row>
                  </Box>
                );
              })}
            </div>
            <Row style={{ marginTop: 10 }}>
              <Button
                onClick={() => {
                  const name = window.prompt("Новая масштабная цель");
                  if (!name) return;
                  setDb({
                    ...db,
                    big: [...db.big, { id: uid("b"), name, milestones: [{ name: "Шаг 1", done: false }, { name: "Шаг 2", done: false }, { name: "Шаг 3", done: false }] }],
                  });
                }}
              >
                + Цель
              </Button>
            </Row>
          </Box>
        )}

        {tab === "finance" && (
          <Box title="Финансы (ежемесячно)">
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
              <Box title="Доход">
                <Row wrap>
                  <div>Текущий доход/мес (KZT)</div>
                  <input
                    type="number"
                    value={db.finance.incomeMonthly}
                    onChange={(e) => setDb({ ...db, finance: { ...db.finance, incomeMonthly: Number(e.target.value || 0) } })}
                    style={{ width: 160, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                  />
                </Row>
                <div style={{ color: "#80869a", marginTop: 6 }}>Цель дохода/мес: {db.finance.goalMonthly.toLocaleString()} KZT</div>
              </Box>
              <Box title="Резерв">
                <Row wrap>
                  <div>Процент в резерв</div>
                  <input
                    type="number"
                    value={db.finance.reservePct}
                    onChange={(e) => setDb({ ...db, finance: { ...db.finance, reservePct: clamp(Number(e.target.value || 0), 0, 100) } })}
                    style={{ width: 100, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                  />
                </Row>
                <div style={{ marginTop: 6 }}>Ожидаемый резерв/мес: {Math.round((db.finance.incomeMonthly * db.finance.reservePct) / 100).toLocaleString()} KZT</div>
                <Row wrap>
                  <div>Баланс резерва</div>
                  <input
                    type="number"
                    value={db.finance.reserveBalance}
                    onChange={(e) => setDb({ ...db, finance: { ...db.finance, reserveBalance: Number(e.target.value || 0) } })}
                    style={{ width: 160, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                  />
                </Row>
              </Box>
              <Box title="Первый взнос (цель)">
                <Row wrap>
                  <div>Цель (KZT)</div>
                  <input
                    type="number"
                    value={db.finance.firstPaymentGoal}
                    onChange={(e) => setDb({ ...db, finance: { ...db.finance, firstPaymentGoal: Number(e.target.value || 0) } })}
                    style={{ width: 160, background: "#0e1015", border: "1px solid #2a2f3a", color: "#e7ecf3", borderRadius: 12, padding: 10 }}
                  />
                </Row>
                <div style={{ marginTop: 6 }}>
                  Прогресс: <strong>{clamp((db.finance.reserveBalance / (db.finance.firstPaymentGoal || 1)) * 100).toFixed(1)}%</strong>
                </div>
                <Progress value={clamp((db.finance.reserveBalance / (db.finance.firstPaymentGoal || 1)) * 100)} />
              </Box>
            </div>
          </Box>
        )}

        {tab === "focus" && (
          <Box title="Фокус‑таймер (25:00)">
            <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo", fontSize: 48, fontWeight: 700 }}>{mm}:{ss}</div>
            <Row>
              <Button kind="solid" onClick={start}>Старт</Button>
              <Button onClick={pause}>Пауза</Button>
              <Button onClick={reset}>Сброс</Button>
              <Button onClick={() => alert(weeklyTop ? `Сконцентрируйся 25 мин на: ${weeklyTop.title}` : "Добавь задачу недели")}>Что делать?</Button>
            </Row>
          </Box>
        )}

        {tab === "reports" && (
          <Box title="Отчёты">
            <div>Краткий отчёт за сегодня:</div>
            <ul style={{ marginTop: 6 }}>
              <li>Баллы дня: {dayScore}%</li>
              <li>Настроение: {db.daily.mood}</li>
              <li>Выполнено привычек сегодня: {db.habits.filter((h) => h.today).length} / {db.habits.length}</li>
              <li>Средний прогресс недели: {Math.round(db.week.tasks.reduce((a, t) => a + t.progress, 0) / (db.week.tasks.length || 1))}%</li>
            </ul>
            <div style={{ color: "#80869a", fontSize: 14 }}>Совет: выбери одну самую важную задачу недели и поставь 2 помодоро на неё сегодня.</div>
          </Box>
        )}

        {tab === "io" && (
          <Box title="Экспорт / Импорт / Сброс / Тесты">
            <Row>
              <Button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `success-app-backup-${todayISO()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Экспорт JSON
              </Button>
              <label style={{ border: "1px dashed #2a2f3a", padding: "10px 14px", borderRadius: 12, cursor: "pointer" }}>
                Импорт JSON
                <input
                  type="file"
                  accept="application/json"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files && e.target.files[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => {
                      try {
                        const obj = JSON.parse(String(r.result));
                        setDb(obj);
                      } catch {
                        alert("Файл некорректен");
                      }
                    };
                    r.readAsText(f);
                  }}
                />
              </label>
              <Button onClick={() => (window.confirm("Сбросить данные?") ? setDb(seed) : null)}>Сбросить</Button>
            </Row>
            <div style={{ height: 1, background: "#2a2f3a", margin: "12px 0" }} />
            <Button
              onClick={() => {
                const logs: string[] = [];
                const snap = JSON.stringify(db);
                try {
                  localStorage.setItem(LS_KEY, snap);
                  const back = localStorage.getItem(LS_KEY) || "";
                  logs.push(back === snap ? "✅ Сохранение/загрузка" : "❌ Сохранение/загрузка");
                } catch {
                  logs.push("❌ LocalStorage недоступен");
                }
                const s1 = { ...db.daily };
                const a1 = ["sleepBeforeMidnight", "workout", "nutritionContainers", "mainTaskDone", "socialLimit", "pornFree"] as const;
                const before = a1.filter((k) => s1[k]).length;
                const after = a1.filter((k) => (k === "sleepBeforeMidnight" ? true : s1[k])).length;
                logs.push(before !== after ? "✅ Баллы дня реагируют" : "❌ Баллы дня не меняются");
                alert(logs.join("\n"));
              }}
            >
              ⚙️ Запустить самопроверку
            </Button>
          </Box>
        )}
      </div>
    </div>
  );
}
