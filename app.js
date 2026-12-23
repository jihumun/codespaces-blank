const STORAGE_KEY = "wrong-note-entries-v1";

const starterEntries = [
  {
    id: "seed-1",
    question: "OSI 7계층 중 라우팅을 담당하며 패킷을 전달하는 계층은?",
    subject: "정보처리기사",
    difficulty: "보통",
    answer: "네트워크 계층(Network Layer, 3계층)",
    note: "라우터는 네트워크 계층에서 IP 주소를 기반으로 최적 경로를 선택한다.",
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    mastered: false,
  },
  {
    id: "seed-2",
    question: "컴퓨터의 주기억장치와 CPU 사이에서 속도 차이를 줄이는 고속 기억장치는?",
    subject: "컴퓨터활용능력",
    difficulty: "쉬움",
    answer: "캐시 메모리(Cache Memory)",
    note: "자주 사용하는 데이터와 명령어를 저장해 CPU의 대기 시간을 줄인다.",
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    mastered: false,
  },
  {
    id: "seed-3",
    question: "훈민정음을 창제한 조선의 왕은 누구인가요?",
    subject: "한국사",
    difficulty: "쉬움",
    answer: "세종대왕",
    note: "1443년 창제, 1446년 반포했다.",
    createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    mastered: true,
  },
];

const subjectIcons = {
  정보처리기사: "⌘",
  컴퓨터활용능력: "▦",
  한국사: "◉",
  토익: "A",
  기타: "＋",
};

let entries = loadEntries();
let activeView = "dashboard";
let activeFilter = "all";
let reviewQueue = [];
let reviewIndex = 0;
let showingAnswer = false;
let reviewCompleted = false;
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[char]));

function loadEntries() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(starterEntries));
      return [...starterEntries];
    }
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error("저장된 오답 노트 형식이 올바르지 않습니다.");
    return parsed;
  } catch (error) {
    console.error("오답 노트를 불러오지 못했습니다.", error);
    return [...starterEntries];
  }
}

function persistEntries() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (error) {
    console.error("오답 노트를 저장하지 못했습니다.", error);
    showToast("저장에 실패했어요. 브라우저 저장 공간을 확인해 주세요.");
    return false;
  }
  return true;
}

function formattedDate(value, options = { month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("ko-KR", options).format(new Date(value));
}

function sortedEntries(list = entries) {
  return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function render() {
  renderStats();
  renderRecent();
  renderSubjects();
  renderSubjectNavigation();
  renderMistakes();
  renderReview();
}

function renderStats() {
  const mastered = entries.filter((entry) => entry.mastered).length;
  const pending = entries.length - mastered;
  const rate = entries.length ? Math.round((mastered / entries.length) * 100) : 0;
  $("#stat-total").innerHTML = `${entries.length}<span>개</span>`;
  $("#stat-review").innerHTML = `${pending}<span>개</span>`;
  $("#stat-mastered").innerHTML = `${mastered}<span>개</span>`;
  $("#stat-rate").innerHTML = `${rate}<span>%</span>`;
  $("#progress-fill").style.width = `${rate}%`;
  $("#nav-count").textContent = entries.length;
  $("#filter-all-count").textContent = entries.length;
  $("#filter-review-count").textContent = pending;
  $("#filter-mastered-count").textContent = mastered;
}

function renderRecent() {
  const recent = sortedEntries().slice(0, 4);
  $("#recent-list").innerHTML = recent.length
    ? recent.map((entry) => `
      <div class="recent-item">
        <div class="recent-main">
          <span class="subject-dot">${escapeHTML((subjectIcons[entry.subject] || "＋"))}</span>
          <div class="recent-copy"><strong>${escapeHTML(entry.question)}</strong><span>${escapeHTML(entry.subject)} · ${formattedDate(entry.createdAt)}</span></div>
        </div>
        <span class="status-pill ${entry.mastered ? "mastered" : ""}">${entry.mastered ? "정복 완료" : "복습 필요"}</span>
      </div>`).join("")
    : '<div class="recent-empty">아직 기록된 오답이 없어요. 첫 오답을 기록해 보세요!</div>';
}

function getSubjectStats() {
  const stats = new Map();
  entries.forEach((entry) => {
    const current = stats.get(entry.subject) || { total: 0, mastered: 0 };
    current.total += 1;
    if (entry.mastered) current.mastered += 1;
    stats.set(entry.subject, current);
  });
  return [...stats.entries()].sort((a, b) => b[1].total - a[1].total);
}

function renderSubjects() {
  const subjects = getSubjectStats();
  $("#subject-list").innerHTML = subjects.length
    ? subjects.slice(0, 4).map(([subject, stats]) => {
      const rate = Math.round((stats.mastered / stats.total) * 100);
      return `<div class="subject-progress">
        <div class="subject-progress-heading"><span>${escapeHTML(subject)}</span><span>${stats.mastered}/${stats.total} 정복</span></div>
        <div class="subject-track"><span style="width:${rate}%"></span></div>
      </div>`;
    }).join("")
    : '<div class="subject-empty">오답을 기록하면<br />과목별 현황을 볼 수 있어요.</div>';
}

function renderSubjectNavigation() {
  const subjects = getSubjectStats();
  $("#subject-nav").innerHTML = subjects.length
    ? subjects.slice(0, 5).map(([subject, stats]) => `
      <button class="subject-link" data-subject="${escapeHTML(subject)}" title="${escapeHTML(subject)}">
        <span class="subject-icon">${escapeHTML(subjectIcons[subject] || "＋")}</span>
        <span>${escapeHTML(subject)}</span><span class="subject-number">${stats.total}</span>
      </button>`).join("")
    : '<span class="subject-link" style="opacity:.65;cursor:default"><span class="subject-icon">＋</span><span>오답을 추가해 보세요</span></span>';
}

function populateSubjectFilter() {
  const current = $("#subject-filter").value || "all";
  const subjects = [...new Set(entries.map((entry) => entry.subject))].sort();
  $("#subject-filter").innerHTML = `<option value="all">모든 과목</option>${subjects.map((subject) => `<option value="${escapeHTML(subject)}">${escapeHTML(subject)}</option>`).join("")}`;
  if (subjects.includes(current)) $("#subject-filter").value = current;
}

function renderMistakes() {
  populateSubjectFilter();
  const query = $("#search-input").value.trim().toLocaleLowerCase();
  const subject = $("#subject-filter").value;
  const filtered = sortedEntries().filter((entry) => {
    const matchesStatus = activeFilter === "all" || (activeFilter === "mastered" ? entry.mastered : !entry.mastered);
    const matchesSubject = subject === "all" || entry.subject === subject;
    const searchable = `${entry.question} ${entry.answer || ""} ${entry.note || ""} ${entry.subject}`.toLocaleLowerCase();
    return matchesStatus && matchesSubject && searchable.includes(query);
  });

  $("#mistakes-table").innerHTML = filtered.map((entry) => `
    <tr>
      <td class="question-cell" title="${escapeHTML(entry.question)}">${escapeHTML(entry.question)}</td>
      <td><span class="subject-chip">${escapeHTML(entry.subject)}</span></td>
      <td><span class="difficulty ${difficultyClass(entry.difficulty)}">${escapeHTML(entry.difficulty || "보통")}</span></td>
      <td>${formattedDate(entry.createdAt, { year: "numeric", month: "2-digit", day: "2-digit" })}</td>
      <td><span class="status-pill ${entry.mastered ? "mastered" : ""}">${entry.mastered ? "정복 완료" : "복습 필요"}</span></td>
      <td><div class="row-actions">
        <button class="row-action" data-action="review" data-id="${escapeHTML(entry.id)}" aria-label="복습">↗</button>
        <button class="row-action" data-action="edit" data-id="${escapeHTML(entry.id)}" aria-label="수정">✎</button>
        <button class="row-action delete" data-action="delete" data-id="${escapeHTML(entry.id)}" aria-label="삭제">×</button>
      </div></td>
    </tr>`).join("");
  $("#list-empty").classList.toggle("hidden", filtered.length > 0);
  $("#list-empty").textContent = entries.length ? "검색 결과가 없어요. 다른 검색어나 필터를 선택해 보세요." : "아직 오답이 없어요. 오른쪽 위의 오답 추가 버튼으로 기록해 보세요.";
}

function difficultyClass(difficulty) {
  if (difficulty === "쉬움") return "easy";
  if (difficulty === "어려움") return "hard";
  return "normal";
}

function renderReview() {
  const root = $("#review-layout");
  if (reviewCompleted || !reviewQueue.length || reviewIndex >= reviewQueue.length) {
    const justCompleted = reviewCompleted;
    root.innerHTML = `<div class="review-complete">
      <div class="complete-icon">${justCompleted ? "✓" : "✦"}</div>
      <h2>${justCompleted ? "오늘 복습을 마쳤어요!" : "복습할 오답이 없어요"}</h2>
      <p>${justCompleted ? "꾸준히 쌓아온 노력이 빛나고 있어요." : "새로운 오답을 기록하거나, 정복한 문제를 다시 확인해 보세요."}</p>
      <button id="review-again">${justCompleted ? "복습 다시 시작하기" : "오답 추가하기"}</button>
    </div>`;
    $("#review-again").addEventListener("click", () => {
      if (justCompleted) startReview();
      else openEntryDialog();
    });
    return;
  }
  const entry = entries.find((item) => item.id === reviewQueue[reviewIndex]);
  if (!entry) {
    reviewIndex += 1;
    renderReview();
    return;
  }
  root.innerHTML = `<article class="panel review-card">
    <div class="review-card-top"><span class="subject-chip">${escapeHTML(entry.subject)}</span><span class="review-counter"><strong>${reviewIndex + 1}</strong> / ${reviewQueue.length}</span></div>
    <div class="review-question-label">QUESTION</div>
    <div class="review-question">${escapeHTML(entry.question)}</div>
    ${showingAnswer
      ? `<div class="answer-box"><h3>정답</h3><p>${escapeHTML(entry.answer || "정답이 아직 기록되지 않았어요. 수정 버튼으로 정답을 추가해 보세요.")}</p></div>`
      : '<div class="answer-hidden">정답을 떠올렸다면 아래 버튼을 눌러 확인해 보세요.</div>'}
    ${entry.note ? `<div class="review-note"><strong>기억할 포인트</strong>${escapeHTML(entry.note)}</div>` : ""}
    <div class="review-actions">
      ${showingAnswer
        ? `<button class="review-next" id="review-next">다음 문제 →</button><button class="master-button" id="toggle-master">${entry.mastered ? "복습 필요로 변경" : "알고 있어요 · 정복 완료"}</button>`
        : '<button class="show-answer-button" id="show-answer">정답 확인하기</button>'}
    </div>
  </article>`;
  $("#show-answer")?.addEventListener("click", () => { showingAnswer = true; renderReview(); });
  $("#review-next")?.addEventListener("click", nextReview);
  $("#toggle-master")?.addEventListener("click", () => {
    const previousMastered = entry.mastered;
    entry.mastered = !entry.mastered;
    if (!persistEntries()) {
      entry.mastered = previousMastered;
      return;
    }
    showToast(entry.mastered ? "정복 완료! 잘했어요 🎉" : "복습 필요 목록에 다시 추가했어요.");
    if (entry.mastered) reviewQueue = reviewQueue.filter((id) => id !== entry.id);
    if (reviewIndex >= reviewQueue.length) reviewCompleted = true;
    showingAnswer = false;
    render();
  });
}

function nextReview() {
  if (reviewIndex + 1 >= reviewQueue.length) reviewCompleted = true;
  else reviewIndex += 1;
  showingAnswer = false;
  renderReview();
}

function startReview(entryId) {
  const pending = sortedEntries().filter((entry) => !entry.mastered);
  reviewQueue = entryId ? [entryId, ...pending.filter((entry) => entry.id !== entryId).map((entry) => entry.id)] : pending.map((entry) => entry.id);
  reviewIndex = 0;
  showingAnswer = false;
  reviewCompleted = false;
  showView("review");
  renderReview();
}

function showView(view) {
  activeView = view;
  document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.add("hidden"));
  $(`#${view}-view`).classList.remove("hidden");
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === view));
  const labels = { dashboard: "대시보드", mistakes: "전체 오답", review: "복습하기" };
  $("#page-breadcrumb").textContent = labels[view];
  if (view === "mistakes") renderMistakes();
  if (view === "review") renderReview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function resetForm() {
  $("#entry-form").reset();
  $("#entry-id").value = "";
  $("#dialog-title").textContent = "오답을 기록해요";
  $("#save-entry").innerHTML = '오답 저장하기 <span>→</span>';
}

function openEntryDialog(entry) {
  resetForm();
  if (entry) {
    $("#entry-id").value = entry.id;
    $("#entry-question").value = entry.question;
    $("#entry-subject").value = entry.subject;
    $("#entry-difficulty").value = entry.difficulty || "보통";
    $("#entry-answer").value = entry.answer || "";
    $("#entry-note").value = entry.note || "";
    $("#dialog-title").textContent = "오답을 수정해요";
    $("#save-entry").innerHTML = '수정 내용 저장 <span>→</span>';
  }
  $("#entry-dialog").showModal();
  $("#entry-question").focus();
}

function saveEntry(event) {
  event.preventDefault();
  const id = $("#entry-id").value;
  const existing = entries.find((entry) => entry.id === id);
  const entry = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    question: $("#entry-question").value.trim(),
    subject: $("#entry-subject").value,
    difficulty: $("#entry-difficulty").value,
    answer: $("#entry-answer").value.trim(),
    note: $("#entry-note").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    mastered: existing?.mastered || false,
  };
  if (existing) entries = entries.map((item) => item.id === id ? entry : item);
  else entries.push(entry);
  if (!persistEntries()) {
    if (existing) entries = entries.map((item) => item.id === id ? existing : item);
    else entries = entries.filter((item) => item.id !== entry.id);
    return;
  }
  $("#entry-dialog").close();
  render();
  showToast(existing ? "오답을 수정했어요." : "오답을 기록했어요. 차근차근 복습해 봐요!");
}

function handleTableAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const entry = entries.find((item) => item.id === button.dataset.id);
  if (!entry) return;
  if (button.dataset.action === "edit") openEntryDialog(entry);
  if (button.dataset.action === "review") startReview(entry.id);
  if (button.dataset.action === "delete") {
    if (!window.confirm("이 오답을 삭제할까요? 삭제한 기록은 복구할 수 없어요.")) return;
    const original = entries;
    entries = entries.filter((item) => item.id !== entry.id);
    if (!persistEntries()) {
      entries = original;
      return;
    }
    render();
    showToast("오답을 삭제했어요.");
  }
}

function init() {
  $("#today-date").textContent = formattedDate(new Date(), { year: "numeric", month: "long", day: "numeric", weekday: "short" });
  reviewQueue = sortedEntries().filter((entry) => !entry.mastered).map((entry) => entry.id);
  render();
  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => showView(link.dataset.view)));
  document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.go)));
  $("#open-add").addEventListener("click", () => openEntryDialog());
  $("#open-add-list").addEventListener("click", () => openEntryDialog());
  $("#start-review").addEventListener("click", () => startReview());
  $("#entry-form").addEventListener("submit", saveEntry);
  $("#close-dialog").addEventListener("click", () => $("#entry-dialog").close());
  $("#cancel-dialog").addEventListener("click", () => $("#entry-dialog").close());
  $("#mistakes-table").addEventListener("click", handleTableAction);
  $("#search-input").addEventListener("input", renderMistakes);
  $("#subject-filter").addEventListener("change", renderMistakes);
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((item) => item.classList.toggle("active", item === tab));
    renderMistakes();
  }));
  $("#subject-nav").addEventListener("click", (event) => {
    const link = event.target.closest("[data-subject]");
    if (!link) return;
    showView("mistakes");
    $("#subject-filter").value = link.dataset.subject;
    renderMistakes();
  });
  $("#theme-button").addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    try { localStorage.setItem("wrong-note-dark-mode", document.body.classList.contains("dark-mode") ? "true" : "false"); }
    catch (error) { console.error("테마 설정을 저장하지 못했습니다.", error); }
  });
  try {
    if (localStorage.getItem("wrong-note-dark-mode") === "true") document.body.classList.add("dark-mode");
  } catch (error) { console.error("테마 설정을 불러오지 못했습니다.", error); }
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      showView("mistakes");
      $("#search-input").focus();
    }
    if (event.key === "Escape" && $("#entry-dialog").open) $("#entry-dialog").close();
  });
}

init();
