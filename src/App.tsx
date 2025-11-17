import React, { useEffect, useState } from "react";

type RedRecord = {
  id: string;
  text: string;
  timestamp: number; // Date.now()
};

type ViewMode = "today" | "week";

const STORAGE_KEY = "redRecords_v1";

// 알림에서 쓸 문구들
const NOTIFICATION_MESSAGES = [
  "지금 떠오른 중요한 생각 하나, 빨간 버튼으로 남겨볼까?",
  "오늘 놓치고 싶지 않은 생각이 있으면 빨강으로 기록해줘.",
  "지금 이 순간, 나중에 후회할 것 같은 생각 1개만 남겨볼래?",
];

function getRandomMessage() {
  const idx = Math.floor(Math.random() * NOTIFICATION_MESSAGES.length);
  return NOTIFICATION_MESSAGES[idx];
}

// 오늘 00:00 기준 시간 구하기
function isToday(timestamp: number) {
  const d = new Date(timestamp);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

// 최근 7일인지 확인
function isWithinLast7Days(timestamp: number) {
  const now = Date.now();
  const diff = now - timestamp;
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  return diff <= sevenDays;
}

// 로컬스토리지에서 기록 불러오기
function loadRecords(): RedRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RedRecord[];
    if (!Array.isArray(parsed)) return [];
    // timestamp가 숫자인 것만 필터
    return parsed
      .filter((r) => typeof r.timestamp === "number" && typeof r.text === "string")
      .sort((a, b) => a.timestamp - b.timestamp);
  } catch {
    return [];
  }
}

// 로컬스토리지에 기록 저장
function saveRecords(records: RedRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

// 특정 시간으로부터 다음 알림까지의 ms 계산
function getDelayUntil(hour: number, minute: number) {
  const now = new Date();
  const target = new Date();
  target.setHours(hour, minute, 0, 0);
  if (target <= now) {
    // 이미 지난 시간이면 내일로
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

const App: React.FC = () => {
  const [records, setRecords] = useState<RedRecord[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("today");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [yellowMessage, setYellowMessage] = useState<string | null>(null);

  // 처음 렌더링 시 기록 로드
  useEffect(() => {
    setRecords(loadRecords());
  }, []);

  // records 바뀔 때마다 저장
  useEffect(() => {
    saveRecords(records);
  }, [records]);

  // 알림 권한 요청 + 아침/점심/저녁 알림 예약
  useEffect(() => {
    if (!("Notification" in window)) return;

    // 권한 요청
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }

    // 이미 거부면 아무 것도 안 함
    if (Notification.permission !== "granted") return;

    const timers: number[] = [];

    const scheduleAt = (hour: number, minute: number) => {
      const delay = getDelayUntil(hour, minute);
      const timer = window.setTimeout(function tick() {
        new Notification(getRandomMessage());
        // 24시간 뒤에 다시
        const nextTimer = window.setTimeout(tick, 24 * 60 * 60 * 1000);
        timers.push(nextTimer);
      }, delay);
      timers.push(timer);
    };

    // 예시: 9시, 13시, 20시 (임시 고정)
    scheduleAt(9, 0);
    scheduleAt(13, 0);
    scheduleAt(20, 0);

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const openRedModal = () => {
    setInputText("");
    setIsModalOpen(true);
  };

  const closeRedModal = () => {
    setIsModalOpen(false);
    setInputText("");
  };

  const handleRedSave = () => {
    const text = inputText.trim();
    if (!text) {
      closeRedModal();
      return;
    }

    const newRecord: RedRecord = {
      id: crypto.randomUUID(),
      text,
      timestamp: Date.now(),
    };

    // 기존 + 새 레코드
    let updated = [...records, newRecord];
    // 오래된 순으로 정렬
    updated = updated.sort((a, b) => a.timestamp - b.timestamp);
    // 30개 초과면 가장 오래된 것부터 삭제
    if (updated.length > 30) {
      updated = updated.slice(updated.length - 30);
    }

    setRecords(updated);
    closeRedModal();
  };

  const handleDelete = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleYellowClick = () => {
    // 기록은 남기지 않고, 잠깐 피드백만 보여줌
    setYellowMessage("그냥 지나가도 괜찮아. 중요한 것만 남기면 돼.");
    setTimeout(() => {
      setYellowMessage(null);
    }, 2000);
  };

  const filteredRecords =
    viewMode === "today"
      ? records.filter((r) => isToday(r.timestamp)).sort((a, b) => b.timestamp - a.timestamp)
      : records
          .filter((r) => isWithinLast7Days(r.timestamp))
          .sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div
      style={{
        maxWidth: 480,
        margin: "0 auto",
        padding: "16px",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <header style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 24, marginBottom: 4 }}>오늘의 중요한 순간들</h1>
        <p style={{ fontSize: 14, color: "#666" }}>
          정말 중요한 생각이 떠오를 때만 빨간 버튼으로 남겨두는 앱
        </p>
      </header>

      {/* 뷰 모드 토글 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button
          onClick={() => setViewMode("today")}
          style={{
            flex: 1,
            padding: "8px 0",
            borderRadius: 999,
            border: "1px solid",
            borderColor: viewMode === "today" ? "#222" : "#ccc",
            backgroundColor: viewMode === "today" ? "#222" : "#f5f5f5",
            color: viewMode === "today" ? "#fff" : "#333",
            fontSize: 14,
          }}
        >
          오늘
        </button>
        <button
          onClick={() => setViewMode("week")}
          style={{
            flex: 1,
            padding: "8px 0",
            borderRadius: 999,
            border: "1px solid",
            borderColor: viewMode === "week" ? "#222" : "#ccc",
            backgroundColor: viewMode === "week" ? "#222" : "#f5f5f5",
            color: viewMode === "week" ? "#fff" : "#333",
            fontSize: 14,
          }}
        >
          최근 7일
        </button>
      </div>

      {/* 기록 리스트 */}
      <section
        style={{
          borderRadius: 12,
          border: "1px solid #eee",
          padding: 12,
          minHeight: 120,
          marginBottom: 12,
        }}
      >
        {filteredRecords.length === 0 ? (
          <p style={{ fontSize: 14, color: "#999" }}>
            아직 빨간 기록이 없어. <br />
            진짜 중요하다고 느껴지면 빨간 버튼을 눌러서 한 줄만 남겨봐.
          </p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {filteredRecords.map((record) => {
              const d = new Date(record.timestamp);
              const timeLabel = `${d.getHours().toString().padStart(2, "0")}:${d
                .getMinutes()
                .toString()
                .padStart(2, "0")}`;
              return (
                <li
                  key={record.id}
                  style={{
                    borderRadius: 8,
                    border: "1px solid #eee",
                    padding: 8,
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, color: "#999", marginBottom: 4 }}>{timeLabel}</div>
                    <div style={{ fontSize: 15, color: "#222", whiteSpace: "pre-wrap" }}>
                      {record.text}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(record.id)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#999",
                      fontSize: 16,
                      cursor: "pointer",
                    }}
                    aria-label="삭제"
                  >
                    🗑
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 노란 버튼 피드백 */}
      {yellowMessage && (
        <p
          style={{
            fontSize: 13,
            color: "#b58900",
            marginBottom: 12,
          }}
        >
          {yellowMessage}
        </p>
      )}

      {/* 버튼들 */}
      <section style={{ display: "flex", gap: 12 }}>
        <button
          onClick={openRedModal}
          style={{
            flex: 1,
            padding: "12px 0",
            borderRadius: 999,
            border: "none",
            background: "#ff4d4f",
            color: "#fff",
            fontSize: 16,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          🔴 중요한 생각 기록하기
        </button>
        <button
          onClick={handleYellowClick}
          style={{
            flex: 1,
            padding: "12px 0",
            borderRadius: 999,
            border: "1px solid #f1c40f",
            background: "#fffaf0",
            color: "#9c7a00",
            fontSize: 14,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          🟡 그냥 지나가도 돼
        </button>
      </section>

      {/* 빨강 입력 모달 */}
      {isModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 999,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 12,
              padding: 16,
              width: "90%",
              maxWidth: 400,
              boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
            }}
          >
            <h2 style={{ fontSize: 18, marginBottom: 8 }}>지금 꼭 남기고 싶은 건?</h2>
            <p style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>
              나중에 후회하고 싶지 않은 생각이나 다짐을 한 줄만 적어줘.
            </p>
            <textarea
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              style={{
                width: "100%",
                borderRadius: 8,
                border: "1px solid #ddd",
                padding: 8,
                fontSize: 14,
                resize: "none",
                boxSizing: "border-box",
                marginBottom: 12,
              }}
              placeholder="예: 오늘 회의에서 꼭 한마디는 내 생각을 말해보기"
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                onClick={closeRedModal}
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  border: "1px solid #ccc",
                  background: "#fff",
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                취소
              </button>
              <button
                onClick={handleRedSave}
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  border: "none",
                  background: "#ff4d4f",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
