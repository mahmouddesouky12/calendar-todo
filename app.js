const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
const LOCAL_STORAGE_KEY = "calendar-todo-items";

const state = {
  today: new Date(),
  selectedDate: formatDate(new Date()),
  monthAnchor: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  todos: [],
  supabase: null,
};

const elements = {
  calendarGrid: document.querySelector("#calendar-grid"),
  monthTitle: document.querySelector("#month-title"),
  selectedDate: document.querySelector("#selected-date"),
  todoForm: document.querySelector("#todo-form"),
  todoTitle: document.querySelector("#todo-title"),
  todoList: document.querySelector("#todo-list"),
  message: document.querySelector("#message"),
  previousMonth: document.querySelector("#previous-month"),
  nextMonth: document.querySelector("#next-month"),
  storageStatus: document.querySelector("#storage-status"),
};

init();

function init() {
  if (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase) {
    state.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    elements.storageStatus.innerHTML =
      '<span class="status-dot connected"></span><span>Supabase connected</span>';
  }

  elements.previousMonth.addEventListener("click", () => moveMonth(-1));
  elements.nextMonth.addEventListener("click", () => moveMonth(1));
  elements.todoForm.addEventListener("submit", addTodo);

  loadTodos();
}

async function loadTodos() {
  setMessage("Loading todos...");

  if (!state.supabase) {
    state.todos = getLocalTodos();
    render();
    return;
  }

  const { data, error } = await state.supabase
    .from("todos")
    .select("id,title,due_date,completed,created_at")
    .order("due_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    setMessage(error.message);
    render();
    return;
  }

  state.todos = data || [];
  render();
}

function render() {
  renderCalendar();
  renderTodos();
}

function renderCalendar() {
  elements.monthTitle.textContent = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(state.monthAnchor);

  elements.calendarGrid.innerHTML = "";

  buildCalendarDays(state.monthAnchor).forEach((day) => {
    const button = document.createElement("button");
    const count = state.todos.filter((todo) => todo.due_date === day.dateKey).length;
    const isSelected = day.dateKey === state.selectedDate;
    const isToday = day.dateKey === formatDate(state.today);

    button.className = [
      "day-cell",
      day.isCurrentMonth ? "" : "outside",
      isSelected ? "selected" : "",
      isToday ? "today" : "",
    ].join(" ");
    button.type = "button";
    button.innerHTML = `<span>${day.date.getDate()}</span>`;
    button.addEventListener("click", () => {
      state.selectedDate = day.dateKey;
      render();
    });

    if (count > 0) {
      const badge = document.createElement("span");
      badge.className = "todo-count";
      badge.textContent = count;
      button.appendChild(badge);
    }

    elements.calendarGrid.appendChild(button);
  });
}

function renderTodos() {
  elements.selectedDate.textContent = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
  }).format(new Date(`${state.selectedDate}T12:00:00`));

  const selectedTodos = state.todos.filter(
    (todo) => todo.due_date === state.selectedDate,
  );

  elements.todoList.innerHTML = "";

  if (selectedTodos.length === 0) {
    setMessage("No tasks for this day.");
    return;
  }

  setMessage("");

  selectedTodos.forEach((todo) => {
    const item = document.createElement("li");
    item.className = "todo-row";

    const label = document.createElement("label");
    label.className = `todo-title ${todo.completed ? "completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.addEventListener("change", () => toggleTodo(todo));

    const title = document.createElement("span");
    title.textContent = todo.title;

    const deleteButton = document.createElement("button");
    deleteButton.className = "danger-button";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${todo.title}`);
    deleteButton.textContent = "x";
    deleteButton.addEventListener("click", () => deleteTodo(todo));

    label.append(checkbox, title);
    item.append(label, deleteButton);
    elements.todoList.appendChild(item);
  });
}

async function addTodo(event) {
  event.preventDefault();

  const title = elements.todoTitle.value.trim();
  if (!title) {
    return;
  }

  elements.todoTitle.value = "";

  if (!state.supabase) {
    state.todos = [
      {
        id: crypto.randomUUID(),
        title,
        due_date: state.selectedDate,
        completed: false,
      },
      ...state.todos,
    ];
    saveLocalTodos();
    render();
    return;
  }

  const { data, error } = await state.supabase
    .from("todos")
    .insert({ title, due_date: state.selectedDate })
    .select("id,title,due_date,completed,created_at")
    .single();

  if (error) {
    setMessage(error.message);
    elements.todoTitle.value = title;
    return;
  }

  state.todos = [data, ...state.todos];
  render();
}

async function toggleTodo(todo) {
  const previousTodos = [...state.todos];
  state.todos = state.todos.map((item) =>
    item.id === todo.id ? { ...item, completed: !todo.completed } : item,
  );
  render();

  if (!state.supabase) {
    saveLocalTodos();
    return;
  }

  const { error } = await state.supabase
    .from("todos")
    .update({ completed: !todo.completed })
    .eq("id", todo.id);

  if (error) {
    state.todos = previousTodos;
    setMessage(error.message);
    render();
  }
}

async function deleteTodo(todo) {
  const previousTodos = [...state.todos];
  state.todos = state.todos.filter((item) => item.id !== todo.id);
  render();

  if (!state.supabase) {
    saveLocalTodos();
    return;
  }

  const { error } = await state.supabase.from("todos").delete().eq("id", todo.id);

  if (error) {
    state.todos = previousTodos;
    setMessage(error.message);
    render();
  }
}

function moveMonth(step) {
  state.monthAnchor = new Date(
    state.monthAnchor.getFullYear(),
    state.monthAnchor.getMonth() + step,
    1,
  );
  renderCalendar();
}

function buildCalendarDays(monthAnchor) {
  const year = monthAnchor.getFullYear();
  const month = monthAnchor.getMonth();
  const firstDay = new Date(year, month, 1);
  const start = new Date(year, month, 1 - firstDay.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);

    return {
      date,
      dateKey: formatDate(date),
      isCurrentMonth: date.getMonth() === month,
    };
  });
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getLocalTodos() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLocalTodos() {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state.todos));
}

function setMessage(message) {
  elements.message.textContent = message;
  elements.message.classList.toggle("hidden", !message);
}
