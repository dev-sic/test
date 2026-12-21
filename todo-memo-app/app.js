(function () {
  "use strict";

  var STORAGE_KEY = "halil-memo-app-v1";
  var PRIORITY_LABEL = { high: "높음", medium: "보통", low: "낮음" };
  var MEMO_COLORS = ["yellow", "green", "blue", "pink", "purple", "gray"];
  var COLOR_LABEL = {
    yellow: "노랑",
    green: "초록",
    blue: "파랑",
    pink: "분홍",
    purple: "보라",
    gray: "회색",
  };

  var state = {
    theme: "light",
    tab: "todo",
    filter: "all",
    query: "",
    todos: [],
    memos: [],
    editingTodoId: null,
    memoColor: "yellow",
  };

  var els = {};

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function addDaysISO(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function sampleData() {
    return {
      theme: preferredTheme(),
      todos: [
        {
          id: uid(),
          title: "장보기: 우유와 과일 사기",
          completed: false,
          priority: "high",
          due: todayISO(),
          createdAt: Date.now() - 30000,
        },
        {
          id: uid(),
          title: "저녁 산책 30분",
          completed: false,
          priority: "medium",
          due: addDaysISO(1),
          createdAt: Date.now() - 20000,
        },
        {
          id: uid(),
          title: "메일 확인하기",
          completed: true,
          priority: "low",
          due: "",
          createdAt: Date.now() - 10000,
        },
      ],
      memos: [
        {
          id: uid(),
          title: "이번 주 회의 메모",
          body: "월요일 오전 10시 팀 회의.\n안건: 일정 공유, 역할 분담.",
          pinned: true,
          color: "blue",
          updatedAt: Date.now() - 20000,
        },
        {
          id: uid(),
          title: "읽고 싶은 책",
          body: "주말에 도서관에서 빌려 올 책 목록을 정리해 두기.",
          pinned: false,
          color: "yellow",
          updatedAt: Date.now() - 10000,
        },
        {
          id: uid(),
          title: "주말 계획",
          body: "토요일: 장보기와 청소\n일요일: 가족과 점심",
          pinned: false,
          color: "green",
          updatedAt: Date.now(),
        },
      ],
    };
  }

  function preferredTheme() {
    try {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "dark";
      }
    } catch (err) {
      /* ignore */
    }
    return "light";
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var seeded = sampleData();
        saveState(seeded);
        return seeded;
      }
      var parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === "dark" ? "dark" : "light",
        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
        memos: Array.isArray(parsed.memos) ? parsed.memos : [],
      };
    } catch (err) {
      var fallback = sampleData();
      saveState(fallback);
      return fallback;
    }
  }

  function saveState(data) {
    var payload = data || {
      theme: state.theme,
      todos: state.todos,
      memos: state.memos,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function persist() {
    saveState();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDue(due) {
    if (!due) return "";
    var parts = due.split("-");
    if (parts.length !== 3) return due;
    return Number(parts[1]) + "월 " + Number(parts[2]) + "일";
  }

  function isOverdue(todo) {
    return Boolean(todo.due) && !todo.completed && todo.due < todayISO();
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    var dark = state.theme === "dark";
    els.themeToggle.setAttribute("aria-label", dark ? "라이트 모드로 전환" : "다크 모드로 전환");
    els.themeToggle.querySelector(".theme-icon").textContent = dark ? "☀️" : "🌙";
  }

  function setTab(tab) {
    state.tab = tab;
    var todoOn = tab === "todo";
    els.tabTodo.classList.toggle("is-active", todoOn);
    els.tabMemo.classList.toggle("is-active", !todoOn);
    els.tabTodo.setAttribute("aria-selected", todoOn ? "true" : "false");
    els.tabMemo.setAttribute("aria-selected", todoOn ? "false" : "true");
    els.panelTodo.hidden = !todoOn;
    els.panelMemo.hidden = todoOn;
    els.panelTodo.classList.toggle("is-active", todoOn);
    els.panelMemo.classList.toggle("is-active", !todoOn);
  }

  function visibleTodos() {
    return state.todos
      .slice()
      .sort(function (a, b) {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        var order = { high: 0, medium: 1, low: 2 };
        if (order[a.priority] !== order[b.priority]) return order[a.priority] - order[b.priority];
        return (b.createdAt || 0) - (a.createdAt || 0);
      })
      .filter(function (todo) {
        if (state.filter === "active") return !todo.completed;
        if (state.filter === "done") return todo.completed;
        return true;
      });
  }

  function renderTodos() {
    var items = visibleTodos();
    var remaining = state.todos.filter(function (todo) {
      return !todo.completed;
    }).length;
    els.todoCount.textContent = "남은 할 일 " + remaining + "개";
    els.clearCompleted.hidden = !state.todos.some(function (todo) {
      return todo.completed;
    });

    if (!items.length) {
      els.todoList.innerHTML = "";
      els.todoEmpty.hidden = false;
      return;
    }

    els.todoEmpty.hidden = true;
    els.todoList.innerHTML = items
      .map(function (todo) {
        var editing = state.editingTodoId === todo.id;
        var titleHtml = editing
          ? '<input class="todo-edit" data-edit-input="' +
            escapeHtml(todo.id) +
            '" maxlength="120" value="' +
            escapeHtml(todo.title) +
            '" />'
          : '<p class="todo-title" data-edit="' + escapeHtml(todo.id) + '">' + escapeHtml(todo.title) + "</p>";
        var dueBadge = todo.due
          ? '<span class="badge' +
            (isOverdue(todo) ? " overdue" : "") +
            '">' +
            (isOverdue(todo) ? "지남 · " : "마감 · ") +
            escapeHtml(formatDue(todo.due)) +
            "</span>"
          : "";
        return (
          '<li class="todo-item' +
          (todo.completed ? " is-done" : "") +
          '" data-id="' +
          escapeHtml(todo.id) +
          '">' +
          '<input class="todo-check" type="checkbox" data-toggle="' +
          escapeHtml(todo.id) +
          '"' +
          (todo.completed ? " checked" : "") +
          ' aria-label="완료 표시" />' +
          '<div class="todo-main">' +
          titleHtml +
          '<div class="todo-meta">' +
          '<span class="badge ' +
          escapeHtml(todo.priority) +
          '">' +
          escapeHtml(PRIORITY_LABEL[todo.priority] || "보통") +
          "</span>" +
          dueBadge +
          "</div></div>" +
          '<div class="todo-actions">' +
          '<button type="button" class="tiny-btn" data-edit="' +
          escapeHtml(todo.id) +
          '" aria-label="수정">✎</button>' +
          '<button type="button" class="tiny-btn" data-delete="' +
          escapeHtml(todo.id) +
          '" aria-label="삭제">🗑</button>' +
          "</div></li>"
        );
      })
      .join("");

    if (state.editingTodoId) {
      var input = els.todoList.querySelector("[data-edit-input]");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
  }

  function visibleMemos() {
    var q = state.query.trim().toLowerCase();
    return state.memos
      .slice()
      .sort(function (a, b) {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      })
      .filter(function (memo) {
        if (!q) return true;
        return (memo.title + " " + memo.body).toLowerCase().indexOf(q) !== -1;
      });
  }

  function renderMemos() {
    var items = visibleMemos();
    if (!items.length) {
      els.memoGrid.innerHTML = "";
      els.memoEmpty.hidden = false;
      els.memoEmpty.textContent = state.query.trim()
        ? "검색 결과가 없습니다."
        : "표시할 메모가 없습니다.";
      return;
    }

    els.memoEmpty.hidden = true;
    els.memoGrid.innerHTML = items
      .map(function (memo) {
        return (
          '<article class="memo-card ' +
          escapeHtml(memo.color || "yellow") +
          '" data-id="' +
          escapeHtml(memo.id) +
          '">' +
          '<div class="memo-card-head">' +
          "<div>" +
          (memo.pinned ? '<div class="pin-flag">고정됨</div>' : "") +
          "<h3>" +
          escapeHtml(memo.title) +
          "</h3></div>" +
          '<div class="memo-actions">' +
          '<button type="button" class="tiny-btn" data-pin="' +
          escapeHtml(memo.id) +
          '" aria-label="' +
          (memo.pinned ? "고정 해제" : "고정") +
          '">' +
          (memo.pinned ? "📌" : "📍") +
          "</button>" +
          '<button type="button" class="tiny-btn" data-edit-memo="' +
          escapeHtml(memo.id) +
          '" aria-label="수정">✎</button>' +
          '<button type="button" class="tiny-btn" data-delete-memo="' +
          escapeHtml(memo.id) +
          '" aria-label="삭제">🗑</button>' +
          "</div></div>" +
          "<p>" +
          escapeHtml(memo.body || "내용 없음") +
          "</p></article>"
        );
      })
      .join("");
  }

  function renderColorPicks() {
    els.memoColors.innerHTML = MEMO_COLORS.map(function (color) {
      return (
        '<button type="button" class="color-pick ' +
        color +
        (state.memoColor === color ? " is-active" : "") +
        '" data-color="' +
        color +
        '" aria-label="' +
        COLOR_LABEL[color] +
        '"></button>'
      );
    }).join("");
  }

  function openMemoModal(memo) {
    var isEdit = Boolean(memo);
    els.memoModalTitle.textContent = isEdit ? "메모 수정" : "새 메모";
    els.memoId.value = isEdit ? memo.id : "";
    els.memoTitle.value = isEdit ? memo.title : "";
    els.memoBody.value = isEdit ? memo.body : "";
    els.memoPinned.checked = isEdit ? Boolean(memo.pinned) : false;
    state.memoColor = isEdit ? memo.color || "yellow" : "yellow";
    els.deleteMemoBtn.hidden = !isEdit;
    renderColorPicks();
    els.memoModal.hidden = false;
    els.memoTitle.focus();
  }

  function closeMemoModal() {
    els.memoModal.hidden = true;
    els.memoForm.reset();
    els.memoId.value = "";
  }

  function findTodo(id) {
    return state.todos.find(function (todo) {
      return todo.id === id;
    });
  }

  function findMemo(id) {
    return state.memos.find(function (memo) {
      return memo.id === id;
    });
  }

  function commitTodoEdit(id, value) {
    var todo = findTodo(id);
    var next = String(value || "").trim();
    state.editingTodoId = null;
    if (!todo) {
      renderTodos();
      return;
    }
    if (next) todo.title = next;
    persist();
    renderTodos();
  }

  function bind() {
    els.themeToggle.addEventListener("click", function () {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      persist();
    });

    els.tabTodo.addEventListener("click", function () {
      setTab("todo");
    });
    els.tabMemo.addEventListener("click", function () {
      setTab("memo");
    });

    els.todoForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var title = els.todoTitle.value.trim();
      if (!title) return;
      state.todos.unshift({
        id: uid(),
        title: title,
        completed: false,
        priority: els.todoPriority.value || "medium",
        due: els.todoDue.value || "",
        createdAt: Date.now(),
      });
      els.todoForm.reset();
      els.todoPriority.value = "medium";
      persist();
      renderTodos();
      els.todoTitle.focus();
    });

    document.querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.filter = btn.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (chip) {
          chip.classList.toggle("is-active", chip === btn);
        });
        renderTodos();
      });
    });

    els.clearCompleted.addEventListener("click", function () {
      state.todos = state.todos.filter(function (todo) {
        return !todo.completed;
      });
      persist();
      renderTodos();
    });

    els.todoList.addEventListener("click", function (event) {
      var toggle = event.target.closest("[data-toggle]");
      var edit = event.target.closest("[data-edit]");
      var del = event.target.closest("[data-delete]");
      if (toggle) {
        var todo = findTodo(toggle.getAttribute("data-toggle"));
        if (todo) {
          todo.completed = toggle.checked;
          persist();
          renderTodos();
        }
        return;
      }
      if (edit) {
        state.editingTodoId = edit.getAttribute("data-edit");
        renderTodos();
        return;
      }
      if (del) {
        var id = del.getAttribute("data-delete");
        state.todos = state.todos.filter(function (todo) {
          return todo.id !== id;
        });
        persist();
        renderTodos();
      }
    });

    els.todoList.addEventListener("keydown", function (event) {
      var input = event.target.closest("[data-edit-input]");
      if (!input) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commitTodoEdit(input.getAttribute("data-edit-input"), input.value);
      } else if (event.key === "Escape") {
        state.editingTodoId = null;
        renderTodos();
      }
    });

    els.todoList.addEventListener("focusout", function (event) {
      var input = event.target.closest("[data-edit-input]");
      if (!input) return;
      commitTodoEdit(input.getAttribute("data-edit-input"), input.value);
    });

    els.memoSearch.addEventListener("input", function () {
      state.query = els.memoSearch.value;
      renderMemos();
    });

    els.newMemoBtn.addEventListener("click", function () {
      openMemoModal(null);
    });

    els.closeMemoModal.addEventListener("click", closeMemoModal);
    els.cancelMemoBtn.addEventListener("click", closeMemoModal);
    els.memoModal.addEventListener("click", function (event) {
      if (event.target === els.memoModal) closeMemoModal();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !els.memoModal.hidden) closeMemoModal();
    });

    els.memoColors.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-color]");
      if (!btn) return;
      state.memoColor = btn.getAttribute("data-color");
      renderColorPicks();
    });

    els.memoForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var title = els.memoTitle.value.trim();
      if (!title) return;
      var id = els.memoId.value;
      if (id) {
        var memo = findMemo(id);
        if (memo) {
          memo.title = title;
          memo.body = els.memoBody.value.trim();
          memo.pinned = els.memoPinned.checked;
          memo.color = state.memoColor;
          memo.updatedAt = Date.now();
        }
      } else {
        state.memos.unshift({
          id: uid(),
          title: title,
          body: els.memoBody.value.trim(),
          pinned: els.memoPinned.checked,
          color: state.memoColor,
          updatedAt: Date.now(),
        });
      }
      persist();
      closeMemoModal();
      renderMemos();
    });

    els.deleteMemoBtn.addEventListener("click", function () {
      var id = els.memoId.value;
      if (!id) return;
      state.memos = state.memos.filter(function (memo) {
        return memo.id !== id;
      });
      persist();
      closeMemoModal();
      renderMemos();
    });

    els.memoGrid.addEventListener("click", function (event) {
      var pin = event.target.closest("[data-pin]");
      var edit = event.target.closest("[data-edit-memo]");
      var del = event.target.closest("[data-delete-memo]");
      if (pin) {
        var memo = findMemo(pin.getAttribute("data-pin"));
        if (memo) {
          memo.pinned = !memo.pinned;
          memo.updatedAt = Date.now();
          persist();
          renderMemos();
        }
        return;
      }
      if (edit) {
        openMemoModal(findMemo(edit.getAttribute("data-edit-memo")));
        return;
      }
      if (del) {
        var memoId = del.getAttribute("data-delete-memo");
        state.memos = state.memos.filter(function (memo) {
          return memo.id !== memoId;
        });
        persist();
        renderMemos();
      }
    });
  }

  function cacheElements() {
    els.themeToggle = document.getElementById("themeToggle");
    els.tabTodo = document.getElementById("tabTodo");
    els.tabMemo = document.getElementById("tabMemo");
    els.panelTodo = document.getElementById("panelTodo");
    els.panelMemo = document.getElementById("panelMemo");
    els.todoForm = document.getElementById("todoForm");
    els.todoTitle = document.getElementById("todoTitle");
    els.todoPriority = document.getElementById("todoPriority");
    els.todoDue = document.getElementById("todoDue");
    els.todoList = document.getElementById("todoList");
    els.todoEmpty = document.getElementById("todoEmpty");
    els.todoCount = document.getElementById("todoCount");
    els.clearCompleted = document.getElementById("clearCompleted");
    els.memoSearch = document.getElementById("memoSearch");
    els.newMemoBtn = document.getElementById("newMemoBtn");
    els.memoGrid = document.getElementById("memoGrid");
    els.memoEmpty = document.getElementById("memoEmpty");
    els.memoModal = document.getElementById("memoModal");
    els.memoModalTitle = document.getElementById("memoModalTitle");
    els.closeMemoModal = document.getElementById("closeMemoModal");
    els.cancelMemoBtn = document.getElementById("cancelMemoBtn");
    els.memoForm = document.getElementById("memoForm");
    els.memoId = document.getElementById("memoId");
    els.memoTitle = document.getElementById("memoTitle");
    els.memoBody = document.getElementById("memoBody");
    els.memoPinned = document.getElementById("memoPinned");
    els.memoColors = document.getElementById("memoColors");
    els.deleteMemoBtn = document.getElementById("deleteMemoBtn");
  }

  function init() {
    cacheElements();
    var loaded = loadState();
    state.theme = loaded.theme;
    state.todos = loaded.todos;
    state.memos = loaded.memos;
    applyTheme();
    bind();
    renderTodos();
    renderMemos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
