"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HeartPulse,
  Sparkles,
  User,
} from "lucide-react";

const BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];
const MS_DAY = 24 * 60 * 60 * 1000;

type EligResult = {
  kind: "ok" | "wait";
  badge: string;
  headline: string;
  detail: string;
  copy: string;
  progress: number;
  progressLeft: string;
  progressRight: string;
};

function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function buildResult(
  group: string,
  firstTime: boolean,
  lastDateStr: string,
): EligResult {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (firstTime) {
    return {
      kind: "ok",
      badge: "Eligible now",
      headline: "You can donate today",
      detail: `Blood group ${group} — first-time donors have no waiting period.`,
      copy: `Blood group ${group} — eligible to donate now (first-time donor).`,
      progress: 100,
      progressLeft: "First-time donor",
      progressRight: "Ready now",
    };
  }

  const last = new Date(`${lastDateStr}T00:00:00`);
  const eligible = new Date(last);
  eligible.setDate(eligible.getDate() + 90);
  const eligibleNow = eligible <= today;

  if (eligibleNow) {
    return {
      kind: "ok",
      badge: "Eligible now",
      headline: "You can donate today",
      detail: `Blood group ${group} — 90 days have passed since your last donation on ${formatDate(last)}.`,
      copy: `Blood group ${group} — eligible to donate now (last donation ${formatDate(last)}).`,
      progress: 100,
      progressLeft: `Last donated ${formatDate(last)}`,
      progressRight: "90-day window complete",
    };
  }

  const daysLeft = Math.max(
    1,
    Math.ceil((eligible.getTime() - today.getTime()) / MS_DAY),
  );
  const elapsed = Math.max(
    0,
    Math.min(90, Math.floor((today.getTime() - last.getTime()) / MS_DAY)),
  );

  return {
    kind: "wait",
    badge: "Not yet eligible",
    headline: `Eligible from ${formatDate(eligible)}`,
    detail: `Blood group ${group} — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left in the 90-day recovery window.`,
    copy: `Blood group ${group} — eligible from ${formatDate(eligible)} (last donation ${formatDate(last)}, 90-day interval).`,
    progress: Math.max(4, Math.round((elapsed / 90) * 100)),
    progressLeft: `${elapsed} of 90 days passed`,
    progressRight: `${daysLeft} day${daysLeft === 1 ? "" : "s"} to go`,
  };
}

export default function EligibilityCheck() {
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [firstTime, setFirstTime] = useState(false);
  const [lastDate, setLastDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<EligResult | null>(null);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const runRef = useRef(0);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const steps = useMemo(
    () => [
      { label: "Read donor record", icon: CalendarCheck },
      firstTime
        ? { label: "Confirm first-time donor status", icon: Sparkles }
        : { label: "Apply 90-day recovery window", icon: Clock },
      { label: "Result ready", icon: HeartPulse },
    ],
    [firstTime],
  );

  const resetResult = () => {
    runRef.current++;
    setResult(null);
    setDone(0);
    setRunning(false);
    setError(null);
    setCopied(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    let payload: EligResult;

    if (firstTime) {
      payload = buildResult(bloodGroup, true, "");
    } else {
      if (!lastDate) {
        setError("Choose your last donation date, or pick “Never donated”.");
        return;
      }

      const last = new Date(`${lastDate}T00:00:00`);
      if (Number.isNaN(last.getTime())) {
        setError("Enter a valid date.");
        return;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (last > today) {
        setError("Last donation date can't be in the future.");
        return;
      }

      payload = buildResult(bloodGroup, false, lastDate);
    }

    setDone(0);
    setResult(null);
    setRunning(true);

    const run = ++runRef.current;
    steps.forEach((_, i) => {
      setTimeout(() => {
        if (runRef.current === run) setDone(i + 1);
      }, 380 * (i + 1));
    });
    setTimeout(() => {
      if (runRef.current !== run) return;
      setResult(payload);
      setRunning(false);
    }, 380 * (steps.length + 1));
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.copy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable — ignore */
    }
  };

  return (
    <div id="demo" className="elig elig--embedded">
      <div className="elig__inner">
        <div className="elig__intro">
          <span className="eyebrow">Try it live</span>
          <h3 className="elig__title">See when you can donate next</h3>
          <p className="elig__sub">
            Pick your blood group and tell us about your last donation —
            we&apos;ll calculate the earliest date you&apos;re eligible, free
            and without an account.
          </p>

          <ul className="elig__criteria">
            <li className="elig__criterion">
              <span className="elig__criterion-icon">
                <Clock size={13} />
              </span>
              <span>90 days since your last whole-blood donation</span>
            </li>
            <li className="elig__criterion">
              <span className="elig__criterion-icon">
                <User size={13} />
              </span>
              <span>Aged 18 or older and in good health</span>
            </li>
            <li className="elig__criterion">
              <span className="elig__criterion-icon">
                <HeartPulse size={13} />
              </span>
              <span>Healthy weight, no fever or infection</span>
            </li>
            <li className="elig__criterion">
              <span className="elig__criterion-icon">
                <Building2 size={13} />
              </span>
              <span>Final suitability confirmed by the hospital</span>
            </li>
          </ul>

          <p className="elig__note">
            Based on Cruor&apos;s platform eligibility rules. Final medical
            suitability is always confirmed by the hospital at screening.
          </p>
        </div>

        <div className="elig-card">
          <div className="demo-card__topbar">
            <div className="shot-dots" aria-hidden="true">
              <span className="shot-dot shot-dot--red" />
              <span className="shot-dot shot-dot--amber" />
              <span className="shot-dot shot-dot--green" />
            </div>
            <span className="shot-address">cruor.app/eligibility</span>
            <span className="demo__no-signup">No sign-up needed</span>
          </div>

          <div className="elig-card__body">
            <form className="elig-form" onSubmit={handleSubmit} noValidate>
              <div className="elig-block">
                <span className="elig-label" id="elig-group-label">
                  Blood group
                </span>
                <div
                  className="elig-groups"
                  role="radiogroup"
                  aria-labelledby="elig-group-label"
                >
                  {BLOOD_GROUPS.map((g) => {
                    const active = bloodGroup === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`elig-group ${
                          active ? "elig-group--active" : ""
                        }`}
                        onClick={() => {
                          setBloodGroup(g);
                          resetResult();
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="elig-block">
                <span className="elig-label" id="elig-history-label">
                  Donation history
                </span>
                <div
                  className="elig-mode segmented"
                  role="radiogroup"
                  aria-labelledby="elig-history-label"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!firstTime}
                    className={`segmented__item ${
                      !firstTime ? "segmented__item--active" : ""
                    }`}
                    onClick={() => {
                      setFirstTime(false);
                      resetResult();
                    }}
                  >
                    I&apos;ve donated before
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={firstTime}
                    className={`segmented__item ${
                      firstTime ? "segmented__item--active" : ""
                    }`}
                    onClick={() => {
                      setFirstTime(true);
                      resetResult();
                    }}
                  >
                    Never donated
                  </button>
                </div>

                {firstTime ? (
                  <p className="elig-first-note">
                    <Sparkles size={13} />
                    <span>
                      First-time donors have no waiting period. You can donate
                      as soon as you meet the general criteria.
                    </span>
                  </p>
                ) : (
                  <>
                    <label className="elig-label" htmlFor="elig-last">
                      Last donation date
                    </label>
                    <input
                      id="elig-last"
                      type="date"
                      className="elig-input"
                      max={todayStr}
                      value={lastDate}
                      onChange={(e) => {
                        setLastDate(e.target.value);
                        resetResult();
                      }}
                    />
                    <span className="elig-date-hint">
                      Not sure of the exact day? An approximate date is fine.
                    </span>
                  </>
                )}

                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <button type="submit" className="elig-submit" disabled={running}>
                {running ? (
                  <>
                    <span className="spinner elig-submit__spinner" />{" "}
                    Checking…
                  </>
                ) : (
                  <>
                    Check eligibility <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>

            <div className="elig-side">
              <div className="elig-steps" aria-live="polite">
                {steps.map((step, i) => {
                  const Icon = step.icon;
                  const isDone = i < done;
                  const isActive = running && i === done;
                  return (
                    <div
                      key={step.label}
                      className={`elig-step ${
                        isDone ? "elig-step--done" : ""
                      } ${isActive ? "elig-step--active" : ""}`}
                    >
                      <span className="elig-step__num">
                        {isDone ? (
                          <Check size={13} />
                        ) : isActive ? (
                          <span className="spinner elig-step__spinner" />
                        ) : (
                          <Icon size={13} />
                        )}
                      </span>
                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>

              {result ? (
                <div
                  className={`elig-verdict elig-verdict--${result.kind}`}
                  aria-live="polite"
                >
                  <span className="elig-verdict__badge">
                    {result.kind === "ok" ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <Clock size={12} />
                    )}
                    {result.badge}
                  </span>
                  <p className="elig-verdict__headline">{result.headline}</p>
                  <p className="elig-verdict__detail">{result.detail}</p>
                  <div className="elig-progress">
                    <div className="elig-progress__track">
                      <div
                        className="elig-progress__fill"
                        style={{ width: `${result.progress}%` }}
                      />
                    </div>
                    <div className="elig-progress__meta">
                      <span>{result.progressLeft}</span>
                      <span>{result.progressRight}</span>
                    </div>
                  </div>
                  <div className="elig-verdict__foot">
                    <span className="elig-verdict__fineprint">
                      Whole-blood 90-day interval rule
                    </span>
                    <button
                      type="button"
                      className="elig-copy"
                      onClick={handleCopy}
                    >
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`elig-verdict elig-verdict--idle ${
                    running ? "elig-verdict--running" : ""
                  }`}
                  aria-live="polite"
                >
                  <span className="elig-verdict__icon">
                    {running ? (
                      <span className="spinner" />
                    ) : (
                      <Sparkles size={18} />
                    )}
                  </span>
                  <p className="elig-verdict__headline">
                    {running ? "Checking your record…" : "Your result appears here"}
                  </p>
                  <p className="elig-verdict__detail">
                    {running
                      ? "Running the 90-day rule against today's date."
                      : "Pick a blood group and donation history, then run the check."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
