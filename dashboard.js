// dashboard.js - COMPLETE DATABASE MIGRATION

// Global state variables (Keep these)
let currentUser = null;
let currentDate = new Date();
let selectedDate = new Date();
let currentFilter = 'all'; // for todos
let timerInterval = null;
let timerSeconds = 25 * 60;
let isTimerRunning = false;
let currentTimerMode = 'focus'; // focus, shortBreak, longBreak
let sessionsCompleted = 0;
let studySession = null; // for flashcards

// --- API UTILITY FUNCTION (MUST be at the top) ---
const API_BASE = 'api/';

async function apiFetch(endpoint, method = 'GET', data = null) {
    const url = API_BASE + endpoint;
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        }
    };
    if (data && (method === 'POST' || method === 'PUT' || method === 'DELETE')) {
        options.body = JSON.stringify(data);
    }
    
    const response = await fetch(url, options);
    
    // Handle unauthenticated state (PHP returned 401)
    if (response.status === 401) {
        localStorage.removeItem('currentUser');
        window.location.href = 'index.html';
        return {ok: false, error: 'Session expired'};
    }
    
    return response.json();
}


// --- INITIALIZATION AND AUTHENTICATION ---

document.addEventListener('DOMContentLoaded', async function() {
    const userStr = localStorage.getItem('currentUser');
    if (!userStr) {
        window.location.href = 'index.html';
        return;
    }
    
    currentUser = JSON.parse(userStr);
    document.getElementById('userGreeting').textContent = `Welcome, ${currentUser.name || 'Student'}!`;

    // Setup navigation
    setupNavigation();
    
    // Initial load for the default section (Overview)
    showSection('overview');

    // Initialize individual components
    setupTodoListeners();
    setupDeadlineListeners();
    setupPomodoroTimer();
    setupNoteListeners();
    setupFlashcardListeners();

    // Setup for new components
    setupGoalListeners();
    setupCourseListeners();
    setupGradeListeners();
    setupResourceListeners();
    setupAchievementListeners(); // Achievement is read-only for now

    // Load initial data for the Overview
    loadOverviewData();
    // Initialize the Chatbot
    setupChatbot();
});

function setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(button => {
        button.addEventListener('click', function() {
            navButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            const section = this.getAttribute('data-section');
            showSection(section);
        });
    });
}

function showSection(sectionId) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.add('hidden');
    });
    document.getElementById(sectionId).classList.remove('hidden');

    // Load data specific to the visible section
    switch (sectionId) {
        case 'overview': loadOverviewData(); break;
        case 'calendar': loadCalendarData(); break;
        case 'todos': loadTodos(); break;
        case 'deadlines': loadDeadlines(); break;
        case 'notes': loadNotes(); break;
        case 'flashcards': loadDecks(); break;
        // New sections
        case 'goals': loadGoals(); break;
        case 'courses': loadCourses(); break;
        case 'grades': loadGrades(); break;
        case 'resources': loadResources(); break;
        case 'achievements': loadAchievements(); break;
        case 'pomodoro': updateTimerDisplay(); break;
        case 'statistics': loadStatistics(); break;
    }
}

// --- OVERVIEW ---

async function loadOverviewData() {
    // This is where you call multiple APIs for a snapshot
    const [todos, deadlines, sessions] = await Promise.all([
        apiFetch('todos.php?filter=active'),
        apiFetch('deadlines.php'),
        apiFetch('sessions.php'),
    ]);

    const overviewTodos = document.getElementById('overviewTodos');
    const overviewDeadlines = document.getElementById('overviewDeadlines');
    const overviewSessions = document.getElementById('overviewSessions');

    overviewTodos.innerHTML = '';
    overviewDeadlines.innerHTML = '';
    
    if (todos.ok && todos.todos.length > 0) {
        todos.todos.slice(0, 5).forEach(todo => {
            overviewTodos.innerHTML += `<div class="todo-item flex justify-between items-center py-1">
                <span>${todo.text}</span>
                <span class="text-xs text-gray-500">${todo.subject || ''}</span>
            </div>`;
        });
    } else {
        overviewTodos.innerHTML = '<p class="text-sm text-gray-400">No active tasks. Time to relax!</p>';
    }

    if (deadlines.ok && deadlines.deadlines.length > 0) {
        deadlines.deadlines.slice(0, 3).forEach(d => {
            const date = new Date(d.date).toLocaleDateString();
            overviewDeadlines.innerHTML += `<div class="deadline-item text-sm py-1 border-b border-gray-100 last:border-b-0">
                <p class="font-medium">${d.title}</p>
                <p class="text-xs text-gray-500">${d.subject} - Due: ${date}</p>
            </div>`;
        });
    } else {
        overviewDeadlines.innerHTML = '<p class="text-sm text-gray-400">No upcoming deadlines.</p>';
    }

    if (sessions.ok && sessions.sessions.length > 0) {
        const totalDuration = sessions.sessions.reduce((sum, s) => sum + parseInt(s.duration_minutes), 0);
        overviewSessions.textContent = `${totalDuration} minutes logged so far.`;
    } else {
        overviewSessions.textContent = 'No sessions logged yet.';
    }
}

// --- CALENDAR (Events & Deadlines) ---

async function loadCalendarData() {
    const [events, deadlines] = await Promise.all([
        apiFetch('events.php'),
        apiFetch('deadlines.php'),
    ]);

    const calendarGrid = document.getElementById('calendarGrid');
    calendarGrid.innerHTML = 'Calendar view logic goes here. Needs a calendar library like fullcalendar or custom rendering.';

    // For a simple list view:
    const upcomingList = document.getElementById('upcomingEventsList');
    upcomingList.innerHTML = '';

    let items = [];
    if (events.ok) {
        items = items.concat(events.events.map(e => ({
            type: 'Event',
            title: e.title,
            date: e.event_date,
            time: e.event_time,
            isDeadline: false
        })));
    }
    if (deadlines.ok) {
        // Use 'due_date' (aliased to 'date' in PHP)
        items = items.concat(deadlines.deadlines.map(d => ({
            type: 'Deadline',
            title: d.title,
            date: d.date,
            time: 'All day',
            isDeadline: true
        })));
    }

    // Sort by date (oldest first)
    items.sort((a, b) => new Date(a.date) - new Date(b.date));

    items.filter(item => new Date(item.date) >= new Date()).slice(0, 10).forEach(item => {
        const badge = item.isDeadline ? 'bg-red-500' : 'bg-blue-500';
        upcomingList.innerHTML += `<li class="p-3 border-b flex justify-between items-center hover:bg-gray-50">
            <div>
                <span class="text-sm font-semibold">${item.title}</span>
                <span class="text-xs text-gray-500 block">${item.type} for ${item.subject || 'N/A'}</span>
            </div>
            <div class="text-right">
                <span class="text-sm font-medium">${new Date(item.date).toLocaleDateString()}</span>
                <span class="text-xs text-gray-400 block">${item.time}</span>
            </div>
        </li>`;
    });
}


// --- TODO LISTS ---

function setupTodoListeners() {
    document.getElementById('addTodoForm').addEventListener('submit', addTodo);
    document.getElementById('todoFilter').addEventListener('change', (e) => {
        currentFilter = e.target.value;
        loadTodos();
    });
}

async function loadTodos() {
    const data = await apiFetch(`todos.php?filter=${currentFilter}`);
    const todoList = document.getElementById('todoList');
    todoList.innerHTML = '';

    if (data.ok) {
        data.todos.forEach(todo => {
            const item = document.createElement('div');
            item.className = `todo-item p-3 border-b flex items-center justify-between transition duration-200 ${todo.completed ? 'completed bg-green-50' : 'hover:bg-gray-50'}`;
            item.innerHTML = `
                <div class="flex items-center space-x-3">
                    <input type="checkbox" data-id="${todo.id}" ${todo.completed ? 'checked' : ''} class="w-4 h-4 text-primary-color border-gray-300 rounded focus:ring-primary-dark cursor-pointer">
                    <span class="text-sm ${todo.completed ? 'line-through text-gray-500' : 'text-text-primary'}">${todo.text}</span>
                </div>
                <div class="flex items-center space-x-2">
                    <span class="text-xs font-medium px-2 py-0.5 rounded-full ${getPriorityClass(todo.priority)}">${todo.priority.toUpperCase()}</span>
                    <button data-id="${todo.id}" class="delete-todo-btn text-danger-color hover:text-red-700 p-1 rounded-full transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" />
                        </svg>
                    </button>
                </div>
            `;
            todoList.appendChild(item);
        });

        // Add event listeners for toggling and deleting
        document.querySelectorAll('.todo-item input[type="checkbox"]').forEach(checkbox => {
            checkbox.addEventListener('change', toggleTodoCompletion);
        });
        document.querySelectorAll('.delete-todo-btn').forEach(button => {
            button.addEventListener('click', deleteTodo);
        });
    } else {
        todoList.innerHTML = `<p class="p-3 text-center text-gray-500">${data.error || 'Failed to load todos.'}</p>`;
    }
}

async function addTodo(e) {
    e.preventDefault();
    const text = document.getElementById('todoText').value.trim();
    const priority = document.getElementById('todoPriority').value;
    const subject = document.getElementById('todoSubject').value.trim();
    
    if (!text) return;

    const data = await apiFetch('todos.php', 'POST', { text, priority, subject });
    
    if (data.ok) {
        document.getElementById('todoText').value = '';
        document.getElementById('todoSubject').value = '';
        loadTodos();
    } else {
        alert(`Failed to add todo: ${data.error}`);
    }
}

async function toggleTodoCompletion(e) {
    const id = e.target.getAttribute('data-id');
    const completed = e.target.checked ? 1 : 0;
    
    const data = await apiFetch('todos.php', 'PUT', { id, completed });
    
    if (data.ok) {
        // Optimistic UI update already happened via checkbox change, just reload list
        loadTodos();
    } else {
        // Revert checkbox state on failure
        e.target.checked = !e.target.checked;
        alert(`Failed to update todo: ${data.error}`);
    }
}

async function deleteTodo(e) {
    const id = e.currentTarget.getAttribute('data-id');
    
    const data = await apiFetch('todos.php', 'DELETE', { id });
    
    if (data.ok) {
        loadTodos();
    } else {
        alert(`Failed to delete todo: ${data.error}`);
    }
}

function getPriorityClass(priority) {
    switch (priority) {
        case 'high': return 'bg-danger-color text-white';
        case 'medium': return 'bg-warning-color text-white';
        case 'low': return 'bg-info-color text-white';
        default: return 'bg-gray-200 text-gray-700';
    }
}

// --- DEADLINES ---

function setupDeadlineListeners() {
    document.getElementById('addDeadlineForm').addEventListener('submit', addDeadline);
}

async function loadDeadlines() {
    const data = await apiFetch('deadlines.php');
    const deadlineList = document.getElementById('deadlineList');
    deadlineList.innerHTML = '';

    if (data.ok) {
        // Sort by date (which is due_date aliased)
        data.deadlines.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        data.deadlines.forEach(d => {
            const dateObj = new Date(d.date);
            const formattedDate = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
            
            const item = document.createElement('div');
            item.className = 'deadline-item p-3 border-b flex items-center justify-between hover:bg-gray-50';
            item.innerHTML = `
                <div class="flex-grow">
                    <p class="font-semibold text-text-primary">${d.title}</p>
                    <p class="text-sm text-text-muted">${d.subject} - Due: ${formattedDate}</p>
                </div>
                <button data-id="${d.id}" class="delete-deadline-btn text-danger-color hover:text-red-700 p-1 rounded-full transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" />
                    </svg>
                </button>
            `;
            deadlineList.appendChild(item);
        });

        document.querySelectorAll('.delete-deadline-btn').forEach(button => {
            button.addEventListener('click', deleteDeadline);
        });
    } else {
        deadlineList.innerHTML = `<p class="p-3 text-center text-gray-500">${data.error || 'Failed to load deadlines.'}</p>`;
    }
}

async function addDeadline(e) {
    e.preventDefault();
    const title = document.getElementById('deadlineTitle').value.trim();
    const date = document.getElementById('deadlineDate').value;
    const subject = document.getElementById('deadlineSubject').value.trim();
    
    if (!title || !date) return;

    const data = await apiFetch('deadlines.php', 'POST', { title, date, subject });
    
    if (data.ok) {
        document.getElementById('deadlineTitle').value = '';
        document.getElementById('deadlineDate').value = '';
        document.getElementById('deadlineSubject').value = '';
        loadDeadlines();
        loadCalendarData();
    } else {
        alert(`Failed to add deadline: ${data.error}`);
    }
}

async function deleteDeadline(e) {
    const id = e.currentTarget.getAttribute('data-id');
    
    const data = await apiFetch('deadlines.php', 'DELETE', { id });
    
    if (data.ok) {
        loadDeadlines();
        loadCalendarData();
    } else {
        alert(`Failed to delete deadline: ${data.error}`);
    }
}


// --- POMODORO TIMER & SESSIONS ---

function setupPomodoroTimer() {
    document.getElementById('timerControl').addEventListener('click', toggleTimer);
    document.getElementById('timerSkip').addEventListener('click', skipTimer);
    document.getElementById('pomodoroMode').addEventListener('change', changeMode);
    
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const minutes = Math.floor(timerSeconds / 60);
    const seconds = timerSeconds % 60;
    const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    document.getElementById('timerDisplay').textContent = display;
    
    document.getElementById('currentMode').textContent = currentTimerMode.charAt(0).toUpperCase() + currentTimerMode.slice(1);
}

function getModeDuration(mode) {
    switch(mode) {
        case 'focus': return 25 * 60;
        case 'shortBreak': return 5 * 60;
        case 'longBreak': return 15 * 60;
        default: return 25 * 60;
    }
}

function changeMode(e) {
    if (isTimerRunning) {
        alert('Stop the current timer before changing mode.');
        return;
    }
    const mode = e.target.value;
    currentTimerMode = mode;
    timerSeconds = getModeDuration(mode);
    updateTimerDisplay();
}

function toggleTimer() {
    const controlButton = document.getElementById('timerControl');
    
    if (isTimerRunning) {
        // Stop timer
        clearInterval(timerInterval);
        isTimerRunning = false;
        controlButton.textContent = 'Start';
        controlButton.classList.remove('bg-danger-color');
        controlButton.classList.add('bg-success-color');
    } else {
        // Start timer
        isTimerRunning = true;
        controlButton.textContent = 'Stop';
        controlButton.classList.remove('bg-success-color');
        controlButton.classList.add('bg-danger-color');
        
        timerInterval = setInterval(() => {
            timerSeconds--;
            updateTimerDisplay();
            
            if (timerSeconds <= 0) {
                timerCompleted();
            }
        }, 1000);
    }
}

function skipTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
    document.getElementById('timerControl').textContent = 'Start';
    document.getElementById('timerControl').classList.remove('bg-danger-color');
    document.getElementById('timerControl').classList.add('bg-success-color');

    // Reset to current mode duration
    timerSeconds = getModeDuration(currentTimerMode);
    updateTimerDisplay();
}

function timerCompleted() {
    clearInterval(timerInterval);
    isTimerRunning = false;
    document.getElementById('timerControl').textContent = 'Start';
    document.getElementById('timerControl').classList.remove('bg-danger-color');
    document.getElementById('timerControl').classList.add('bg-success-color');

    if (currentTimerMode === 'focus') {
        sessionsCompleted++;
        logStudySession(getModeDuration('focus') / 60); // Log 25 minutes
        
        // Auto switch to break mode
        if (sessionsCompleted % 4 === 0) {
            currentTimerMode = 'longBreak';
        } else {
            currentTimerMode = 'shortBreak';
        }
    } else {
        // Auto switch back to focus
        currentTimerMode = 'focus';
    }
    
    alert(`Time's up! Starting ${currentTimerMode} mode.`);
    
    // Reset timer to new mode's duration
    timerSeconds = getModeDuration(currentTimerMode);
    document.getElementById('pomodoroMode').value = currentTimerMode;
    updateTimerDisplay();
    
    // Auto-start next timer (optional, but good for flow)
    toggleTimer();
}

async function logStudySession(duration) {
    const data = await apiFetch('sessions.php', 'POST', { 
        type: 'Pomodoro', 
        duration_minutes: duration 
    });
    if (!data.ok) {
        console.error('Failed to log session:', data.error);
    } else {
        // console.log('Session logged successfully.');
        loadStatistics(); // Update stats immediately
    }
}

// --- STATISTICS ---

async function loadStatistics() {
    const data = await apiFetch('sessions.php');
    const statsContainer = document.getElementById('statsGrid');
    statsContainer.innerHTML = '';
    
    if (data.ok) {
        const totalMinutes = data.sessions.reduce((sum, s) => sum + parseInt(s.duration_minutes), 0);
        const totalSessions = data.sessions.length;
        const focusMinutes = data.sessions.filter(s => s.type === 'Pomodoro').reduce((sum, s) => sum + parseInt(s.duration_minutes), 0);
        
        statsContainer.innerHTML += createStatCard('Total Minutes Studied', `${totalMinutes}`, 'bg-primary-light');
        statsContainer.innerHTML += createStatCard('Total Sessions Logged', `${totalSessions}`, 'bg-secondary-color');
        statsContainer.innerHTML += createStatCard('Focus Time (Pomodoro)', `${focusMinutes} min`, 'bg-accent-color');
        
        // Basic Heatmap Mockup (replace with a real library like D3 later)
        const heatmap = document.getElementById('studyHeatmap');
        heatmap.textContent = 'Study Heatmap Placeholder (Requires D3.js or custom rendering)';
    } else {
        statsContainer.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load statistics.'}</p>`;
    }
}

function createStatCard(title, value, bgColor) {
    return `
        <div class="stat-card p-4 rounded-xl shadow-lg border border-gray-100 ${bgColor} text-white">
            <p class="text-lg font-semibold">${value}</p>
            <p class="text-sm opacity-90">${title}</p>
        </div>
    `;
}

// --- NOTES ---

function setupNoteListeners() {
    document.getElementById('newNoteBtn').addEventListener('click', createNewNote);
    // Listeners for note content save will be added dynamically when a note is opened
}

async function loadNotes() {
    const data = await apiFetch('notes.php');
    const noteList = document.getElementById('noteList');
    noteList.innerHTML = '';
    
    if (data.ok) {
        data.notes.forEach(note => {
            const date = new Date(note.updated_at).toLocaleDateString();
            const card = document.createElement('div');
            card.className = 'note-card p-4 border rounded-xl shadow-sm hover:shadow-md transition duration-200 cursor-pointer';
            card.setAttribute('data-id', note.id);
            card.innerHTML = `
                <h3 class="font-semibold text-text-primary mb-1 truncate">${note.title}</h3>
                <p class="text-xs text-text-muted">Last updated: ${date}</p>
            `;
            card.addEventListener('click', () => openNote(note));
            noteList.appendChild(card);
        });
    } else {
        noteList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load notes.'}</p>`;
    }

    // Hide editor by default until a note is selected
    document.getElementById('noteEditor').classList.add('hidden');
}

async function createNewNote() {
    const data = await apiFetch('notes.php', 'POST', { title: 'Untitled Note', content: '' });
    if (data.ok) {
        // Fetch the new note details
        const newNote = { id: data.id, title: 'Untitled Note', content: '', updated_at: new Date().toISOString() };
        openNote(newNote);
        loadNotes(); // Reload sidebar list
    } else {
        alert(`Failed to create note: ${data.error}`);
    }
}

function openNote(note) {
    const editor = document.getElementById('noteEditor');
    const titleInput = document.getElementById('noteTitleInput');
    const contentTextarea = document.getElementById('noteContentTextarea');
    const deleteBtn = document.getElementById('deleteNoteBtn');

    editor.classList.remove('hidden');
    editor.setAttribute('data-current-id', note.id);
    titleInput.value = note.title;
    contentTextarea.value = note.content;

    // Remove old listeners to prevent multiple saves
    titleInput.oninput = () => saveNoteContent(note.id);
    contentTextarea.oninput = () => saveNoteContent(note.id);
    deleteBtn.onclick = () => deleteNote(note.id);
}

function saveNoteContent(id) {
    // Debounce function needed in a real app to prevent saving on every keystroke
    clearTimeout(window.noteSaveTimeout);
    window.noteSaveTimeout = setTimeout(async () => {
        const title = document.getElementById('noteTitleInput').value.trim();
        const content = document.getElementById('noteContentTextarea').value;

        const data = await apiFetch('notes.php', 'PUT', { id, title, content });
        if (data.ok) {
            // Update the list title/date optimistically
            const card = document.querySelector(`.note-card[data-id="${id}"]`);
            if (card) {
                card.querySelector('h3').textContent = title;
                card.querySelector('p').textContent = `Last updated: ${new Date().toLocaleDateString()}`;
            }
        } else {
            console.error('Auto-save failed:', data.error);
        }
    }, 1500); // Wait 1.5 seconds after last input
}

async function deleteNote(id) {
    if (!confirm('Are you sure you want to delete this note?')) return;
    
    const data = await apiFetch('notes.php', 'DELETE', { id });
    
    if (data.ok) {
        loadNotes(); // Reload list
        document.getElementById('noteEditor').classList.add('hidden'); // Hide editor
    } else {
        alert(`Failed to delete note: ${data.error}`);
    }
}

// --- FLASHCARDS ---

function setupFlashcardListeners() {
    document.getElementById('addDeckForm').addEventListener('submit', addDeck);
    document.getElementById('addCardForm').addEventListener('submit', addCard);
    document.getElementById('studyStartBtn').addEventListener('click', startStudySession);
    document.getElementById('flipCardBtn').addEventListener('click', flipCard);
    
    document.getElementById('markEasyBtn').addEventListener('click', () => markCard('easy'));
    document.getElementById('markHardBtn').addEventListener('click', () => markCard('hard'));
}

async function loadDecks() {
    const data = await apiFetch('flashcards.php');
    const deckList = document.getElementById('deckList');
    deckList.innerHTML = '';
    
    if (data.ok) {
        data.decks.forEach(deck => {
            const cardCount = deck.cards.length;
            const masteredCount = deck.cards.filter(c => c.mastered).length;
            
            const card = document.createElement('div');
            card.className = 'deck-card p-4 border rounded-xl shadow-sm hover:shadow-md transition duration-200 cursor-pointer';
            card.setAttribute('data-id', deck.id);
            card.innerHTML = `
                <div class="flex justify-between items-center">
                    <h3 class="font-semibold text-text-primary mb-1">${deck.title}</h3>
                    <button data-id="${deck.id}" class="delete-deck-btn text-danger-color hover:text-red-700 p-1 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" />
                        </svg>
                    </button>
                </div>
                <p class="text-xs text-text-muted">${deck.subject || 'General'}</p>
                <p class="text-xs mt-2">${cardCount} cards total, <span class="text-success-color">${masteredCount}</span> mastered</p>
            `;
            card.querySelector('.delete-deck-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                deleteDeck(deck.id);
            });
            card.addEventListener('click', () => openDeck(deck));
            deckList.appendChild(card);
        });
    } else {
        deckList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load decks.'}</p>`;
    }
    
    // Reset views
    document.getElementById('deckManager').classList.remove('hidden');
    document.getElementById('studyView').classList.add('hidden');
    document.getElementById('cardAdder').classList.add('hidden');
    document.getElementById('currentDeckTitle').textContent = 'Flashcard Decks';
}

async function addDeck(e) {
    e.preventDefault();
    const title = document.getElementById('deckTitleInput').value.trim();
    const subject = document.getElementById('deckSubjectInput').value.trim();
    
    if (!title) return;

    const data = await apiFetch('flashcards.php', 'POST', { action: 'deck', title, subject });
    
    if (data.ok) {
        document.getElementById('deckTitleInput').value = '';
        document.getElementById('deckSubjectInput').value = '';
        loadDecks();
    } else {
        alert(`Failed to add deck: ${data.error}`);
    }
}

async function deleteDeck(id) {
    if (!confirm('Are you sure you want to delete this deck and all its cards?')) return;
    
    const data = await apiFetch('flashcards.php', 'DELETE', { action: 'deck', id });
    
    if (data.ok) {
        loadDecks();
    } else {
        alert(`Failed to delete deck: ${data.error}`);
    }
}

function openDeck(deck) {
    document.getElementById('deckManager').classList.add('hidden');
    document.getElementById('studyView').classList.remove('hidden');
    document.getElementById('cardAdder').classList.remove('hidden');
    document.getElementById('currentDeckTitle').textContent = deck.title;
    document.getElementById('addCardForm').setAttribute('data-deck-id', deck.id);

    // Filter out mastered cards for the study session, but always allow the user to see them if they click 'All Cards'
    const cardsToStudy = deck.cards.filter(c => !c.mastered);
    
    studySession = {
        deckId: deck.id,
        cards: cardsToStudy,
        allCards: deck.cards, // Keep all cards for the card management view
        currentIndex: 0,
        masteredCount: deck.cards.filter(c => c.mastered).length
    };
    
    renderDeckManagement(deck);
}

function renderDeckManagement(deck) {
    const cardListContainer = document.getElementById('cardListContainer');
    cardListContainer.innerHTML = '';

    deck.cards.forEach(card => {
        const item = document.createElement('div');
        item.className = 'card-list-item p-3 border-b flex justify-between items-start hover:bg-gray-50';
        item.innerHTML = `
            <div class="flex-grow">
                <p class="font-medium text-sm">${card.front}</p>
                <p class="text-xs text-text-muted">${card.back}</p>
            </div>
            <div class="flex items-center space-x-2">
                <span class="text-xs font-semibold px-2 py-0.5 rounded-full ${card.mastered ? 'bg-success-color text-white' : 'bg-gray-200 text-gray-700'}">${card.mastered ? 'Mastered' : 'New'}</span>
                <button data-card-id="${card.id}" class="delete-card-btn text-danger-color hover:text-red-700 p-1 rounded-full">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" />
                    </svg>
                </button>
            </div>
        `;
        item.querySelector('.delete-card-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteCard(card.id, deck.id);
        });
        cardListContainer.appendChild(item);
    });

    // Setup Start Study Button State
    const studyStartBtn = document.getElementById('studyStartBtn');
    if (deck.cards.length === 0) {
        studyStartBtn.textContent = 'No Cards Added Yet';
        studyStartBtn.disabled = true;
    } else {
        studyStartBtn.textContent = `Start Studying (${studySession.cards.length} new/review)`;
        studyStartBtn.disabled = studySession.cards.length === 0;
        if (studySession.cards.length === 0) {
             studyStartBtn.textContent = 'All Cards Mastered! 🎉';
        }
    }
}

async function addCard(e) {
    e.preventDefault();
    const deckId = document.getElementById('addCardForm').getAttribute('data-deck-id');
    const front = document.getElementById('cardFrontInput').value.trim();
    const back = document.getElementById('cardBackInput').value.trim();

    if (!front || !back) { alert('Front and back text are required.'); return; }
    
    const data = await apiFetch('flashcards.php', 'POST', { action: 'card', deck_id: deckId, front, back });
    
    if (data.ok) { 
        document.getElementById('cardFrontInput').value = '';
        document.getElementById('cardBackInput').value = '';
        
        // Reload just the cards for the current deck instead of all decks
        const deckData = await apiFetch('flashcards.php');
        const updatedDeck = deckData.decks.find(d => d.id == deckId);
        if (updatedDeck) {
            openDeck(updatedDeck);
        }
    }
    else { alert(`Failed to add card: ${data.error}`); }
}

async function deleteCard(cardId, deckId) {
    if (!confirm('Are you sure you want to delete this card?')) return;
    
    const data = await apiFetch('flashcards.php', 'DELETE', { action: 'card', id: cardId });
    
    if (data.ok) {
        // Reload the current deck view
        const deckData = await apiFetch('flashcards.php');
        const updatedDeck = deckData.decks.find(d => d.id == deckId);
        if (updatedDeck) {
            openDeck(updatedDeck);
        }
    } else {
        alert(`Failed to delete card: ${data.error}`);
    }
}

function startStudySession() {
    if (!studySession || studySession.cards.length === 0) return;
    
    document.getElementById('cardAdder').classList.add('hidden');
    document.getElementById('cardListContainer').parentElement.classList.add('hidden');
    document.getElementById('studyArea').classList.remove('hidden');
    
    // Shuffle the cards
    studySession.cards.sort(() => Math.random() - 0.5);
    studySession.currentIndex = 0;
    
    showCurrentCard();
}

function showCurrentCard() {
    const cardElement = document.getElementById('currentCard');
    const controls = document.getElementById('studyControls');
    
    if (studySession.currentIndex >= studySession.cards.length) {
        // Session complete
        cardElement.innerHTML = `
            <div class="text-center p-8">
                <p class="text-3xl font-bold text-success-color">Session Complete! 🎉</p>
                <p class="text-text-primary mt-2">You reviewed ${studySession.masteredCount} cards.</p>
                <button onclick="loadDecks()" class="mt-4 btn-primary">Back to Decks</button>
            </div>
        `;
        controls.classList.add('hidden');
    } else {
        const card = studySession.cards[studySession.currentIndex];
        cardElement.innerHTML = `<p id="cardFace" class="text-xl font-medium">${card.front}</p>`;
        cardElement.classList.remove('flipped');
        
        document.getElementById('cardCounter').textContent = `Card ${studySession.currentIndex + 1} of ${studySession.cards.length}`;
        controls.classList.remove('hidden');
    }
}

function flipCard() {
    const cardElement = document.getElementById('currentCard');
    const cardFace = document.getElementById('cardFace');
    const card = studySession.cards[studySession.currentIndex];
    
    if (cardElement.classList.contains('flipped')) {
        // Show front
        cardFace.textContent = card.front;
        cardElement.classList.remove('flipped');
    } else {
        // Show back
        cardFace.textContent = card.back;
        cardElement.classList.add('flipped');
    }
}

async function markCard(difficulty) {
    if (!studySession || !studySession.cards[studySession.currentIndex]) return;
    
    const card = studySession.cards[studySession.currentIndex];
    let mastered = card.mastered;

    // Logic to determine if card is now mastered
    if (difficulty === 'easy') {
        mastered = true;
        studySession.masteredCount++;
    }
    
    // API call to update the card status and review count
    const data = await apiFetch('flashcards.php', 'PUT', { 
        action: 'card_review',
        id: card.id, // Corrected to use 'id'
        mastered: mastered
    });
    
    if (!data.ok) { console.error("Failed to update card status:", data.error); }
    
    // If marked as hard, re-add to queue (JS logic) - Simple spaced repetition simulation
    if (difficulty === 'hard') {
        // Re-add to the end for another review
        studySession.cards.push(card); 
    }
    
    // Move to next card
    studySession.currentIndex++;
    showCurrentCard();
}

// --- GOALS (NEW SECTION LOGIC) ---
function setupGoalListeners() {
    document.getElementById('addGoalForm').addEventListener('submit', addGoal);
}

async function loadGoals() {
    const data = await apiFetch('goals.php'); // Assuming you will create this PHP file
    const goalList = document.getElementById('goalList');
    goalList.innerHTML = '';

    if (data.ok) {
        data.goals.forEach(goal => {
            const date = new Date(goal.target_date).toLocaleDateString();
            const progress = goal.progress_percentage || 0;
            const item = document.createElement('div');
            item.className = 'goal-item p-4 border rounded-xl shadow-sm bg-card-bg';
            item.innerHTML = `
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="font-semibold text-text-primary mb-1">${goal.title}</h3>
                        <p class="text-xs text-text-muted">Target: ${date} | Type: ${goal.type}</p>
                    </div>
                    <button data-id="${goal.id}" class="delete-goal-btn text-danger-color hover:text-red-700 p-1 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>
                    </button>
                </div>
                <div class="mt-3">
                    <div class="w-full bg-gray-200 rounded-full h-2.5">
                        <div class="h-2.5 rounded-full bg-primary-color" style="width: ${progress}%"></div>
                    </div>
                    <p class="text-xs mt-1 text-right text-text-secondary">${progress}% Complete</p>
                </div>
            `;
            item.querySelector('.delete-goal-btn').addEventListener('click', deleteGoal);
            goalList.appendChild(item);
        });
    } else {
        goalList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load goals. Ensure goals.php is created.'}</p>`;
    }
}

async function addGoal(e) {
    e.preventDefault();
    const title = document.getElementById('goalTitle').value.trim();
    const target_date = document.getElementById('goalTargetDate').value;
    const type = document.getElementById('goalType').value;
    
    if (!title || !target_date) return;

    const data = await apiFetch('goals.php', 'POST', { title, target_date, type, progress_percentage: 0 });
    
    if (data.ok) {
        e.target.reset();
        loadGoals();
    } else {
        alert(`Failed to add goal: ${data.error}`);
    }
}

async function deleteGoal(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const data = await apiFetch('goals.php', 'DELETE', { id });
    
    if (data.ok) { loadGoals(); }
    else { alert(`Failed to delete goal: ${data.error}`); }
}


// --- COURSES (NEW SECTION LOGIC) ---
function setupCourseListeners() {
    document.getElementById('addCourseForm').addEventListener('submit', addCourse);
}

async function loadCourses() {
    const data = await apiFetch('courses.php'); // Assuming you will create this PHP file
    const courseList = document.getElementById('courseList');
    courseList.innerHTML = '';

    if (data.ok) {
        data.courses.forEach(course => {
            const item = document.createElement('div');
            item.className = 'course-item p-4 border rounded-xl shadow-sm bg-card-bg';
            item.innerHTML = `
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="font-semibold text-text-primary mb-1">${course.name}</h3>
                        <p class="text-xs text-text-muted">Instructor: ${course.instructor || 'N/A'}</p>
                    </div>
                    <button data-id="${course.id}" class="delete-course-btn text-danger-color hover:text-red-700 p-1 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>
                    </button>
                </div>
                <p class="text-sm mt-3">${course.description || 'No description provided.'}</p>
            `;
            item.querySelector('.delete-course-btn').addEventListener('click', deleteCourse);
            courseList.appendChild(item);
        });
    } else {
        courseList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load courses. Ensure courses.php is created.'}</p>`;
    }
}

async function addCourse(e) {
    e.preventDefault();
    const name = document.getElementById('courseName').value.trim();
    const instructor = document.getElementById('courseInstructor').value.trim();
    const description = document.getElementById('courseDescription').value.trim();
    
    if (!name) return;

    const data = await apiFetch('courses.php', 'POST', { name, instructor, description });
    
    if (data.ok) {
        e.target.reset();
        loadCourses();
    } else {
        alert(`Failed to add course: ${data.error}`);
    }
}

async function deleteCourse(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const data = await apiFetch('courses.php', 'DELETE', { id });
    
    if (data.ok) { loadCourses(); }
    else { alert(`Failed to delete course: ${data.error}`); }
}


// --- GRADES (NEW SECTION LOGIC) ---
function setupGradeListeners() {
    document.getElementById('addGradeForm').addEventListener('submit', addGrade);
}

async function loadGrades() {
    const data = await apiFetch('grades.php'); // Assuming you will create this PHP file
    const gradesContainer = document.getElementById('gradesContainer');
    gradesContainer.innerHTML = '';
    
    if (data.ok && data.grades.length > 0) {
        const gradesByCourse = data.grades.reduce((acc, grade) => {
            acc[grade.course_name] = acc[grade.course_name] || [];
            acc[grade.course_name].push(grade);
            return acc;
        }, {});
        
        for (const courseName in gradesByCourse) {
            const courseGrades = gradesByCourse[courseName];
            const avg = (courseGrades.reduce((sum, g) => sum + g.score, 0) / courseGrades.length).toFixed(2);
            
            let html = `<div class="bg-card-bg p-4 rounded-xl shadow-lg mb-6">
                <h3 class="text-xl font-bold text-text-primary mb-3">${courseName} <span class="text-sm text-text-muted"> (Avg: ${avg}%)</span></h3>
                <div class="space-y-2">`;
                
            courseGrades.forEach(grade => {
                html += `
                    <div class="flex justify-between items-center text-sm border-b pb-1">
                        <span class="font-medium">${grade.assignment_name}</span>
                        <div class="flex items-center space-x-2">
                            <span class="${grade.score >= 90 ? 'text-success-color' : grade.score >= 70 ? 'text-warning-color' : 'text-danger-color'} font-bold">${grade.score}%</span>
                            <button data-id="${grade.id}" class="delete-grade-btn text-danger-color hover:text-red-700 p-1 rounded-full">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>
                            </button>
                        </div>
                    </div>
                `;
            });
            html += `</div></div>`;
            gradesContainer.innerHTML += html;
        }
        document.querySelectorAll('.delete-grade-btn').forEach(button => {
            button.addEventListener('click', deleteGrade);
        });

    } else {
        gradesContainer.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'No grades recorded. Ensure grades.php is created.'}</p>`;
    }
}

async function addGrade(e) {
    e.preventDefault();
    const course_name = document.getElementById('gradeCourseName').value.trim();
    const assignment_name = document.getElementById('gradeAssignmentName').value.trim();
    const score = parseInt(document.getElementById('gradeScore').value);
    
    if (!course_name || !assignment_name || isNaN(score) || score < 0 || score > 100) return;

    const data = await apiFetch('grades.php', 'POST', { course_name, assignment_name, score });
    
    if (data.ok) {
        e.target.reset();
        loadGrades();
    } else {
        alert(`Failed to add grade: ${data.error}`);
    }
}

async function deleteGrade(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const data = await apiFetch('grades.php', 'DELETE', { id });
    
    if (data.ok) { loadGrades(); }
    else { alert(`Failed to delete grade: ${data.error}`); }
}


// --- RESOURCES (NEW SECTION LOGIC) ---
function setupResourceListeners() {
    document.getElementById('addResourceForm').addEventListener('submit', addResource);
}

async function loadResources() {
    const data = await apiFetch('resources.php'); // Assuming you will create this PHP file
    const resourceList = document.getElementById('resourceList');
    resourceList.innerHTML = '';

    if (data.ok) {
        data.resources.forEach(resource => {
            const item = document.createElement('a');
            item.href = resource.url;
            item.target = '_blank';
            item.className = 'resource-item p-4 border rounded-xl shadow-sm hover:shadow-md transition duration-200 block bg-card-bg';
            item.innerHTML = `
                <div class="flex justify-between items-start">
                    <h3 class="font-semibold text-accent-color mb-1 truncate">${resource.title}</h3>
                    <button data-id="${resource.id}" class="delete-resource-btn text-danger-color hover:text-red-700 p-1 rounded-full" onclick="event.preventDefault(); event.stopPropagation(); deleteResource(event);">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 100 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v6a1 1 0 11-2 0V8z" clip-rule="evenodd" /></svg>
                    </button>
                </div>
                <p class="text-xs text-text-muted truncate">${resource.subject || 'General'}</p>
            `;
            resourceList.appendChild(item);
        });
    } else {
        resourceList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load resources. Ensure resources.php is created.'}</p>`;
    }
}

async function addResource(e) {
    e.preventDefault();
    const title = document.getElementById('resourceTitle').value.trim();
    let url = document.getElementById('resourceUrl').value.trim();
    const subject = document.getElementById('resourceSubject').value.trim();
    
    if (!title || !url) return;

    // Basic URL normalization
    if (!url.match(/^(http|https):\/\//i)) {
        url = 'http://' + url;
    }

    const data = await apiFetch('resources.php', 'POST', { title, url, subject });
    
    if (data.ok) {
        e.target.reset();
        loadResources();
    } else {
        alert(`Failed to add resource: ${data.error}`);
    }
}

async function deleteResource(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const data = await apiFetch('resources.php', 'DELETE', { id });
    
    if (data.ok) { loadResources(); }
    else { alert(`Failed to delete resource: ${data.error}`); }
}


// --- ACHIEVEMENTS (NEW SECTION LOGIC - READ ONLY) ---
// Note: Achievement tracking logic would be on the server side (PHP) triggered by events (e.g., finishing a goal, logging 10 sessions).
async function loadAchievements() {
    const data = await apiFetch('achievements.php'); // Assuming you will create this PHP file
    const achievementList = document.getElementById('achievementList');
    achievementList.innerHTML = '';

    if (data.ok) {
        data.achievements.forEach(achievement => {
            const isEarned = achievement.earned_at !== null;
            const item = document.createElement('div');
            item.className = `p-4 border rounded-xl shadow-sm ${isEarned ? 'bg-green-50' : 'bg-gray-50'} transition duration-200`;
            item.innerHTML = `
                <div class="flex items-center space-x-3">
                    <span class="text-2xl">${isEarned ? '🏆' : '🔒'}</span>
                    <div>
                        <h3 class="font-semibold text-text-primary">${achievement.name}</h3>
                        <p class="text-sm text-text-muted">${achievement.description}</p>
                    </div>
                </div>
                <p class="text-xs mt-2 text-right ${isEarned ? 'text-success-color' : 'text-danger-color'}">
                    ${isEarned ? `Earned: ${new Date(achievement.earned_at).toLocaleDateString()}` : 'Not yet unlocked'}
                </p>
            `;
            achievementList.appendChild(item);
        });
    } else {
        achievementList.innerHTML = `<p class="p-4 text-center text-gray-500">${data.error || 'Failed to load achievements. Ensure achievements.php is created.'}</p>`;
    }
}

// --- CHATBOT (EXISTING LOGIC) ---

// Chatbot history (limited for context)
let history = [];

function setupChatbot() {
    const chatWidget = document.getElementById('chatWidget');
    const chatToggle = document.getElementById('chatToggle');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    
    if (!chatWidget || !chatToggle || !chatForm || !chatInput) return;

    function appendMessage(sender, text) {
        const chatMessages = document.getElementById('chatMessages');
        const msgDiv = document.createElement('div');
        msgDiv.className = `p-3 rounded-lg max-w-[80%] mb-2 ${sender === 'user' ? 'ml-auto bg-primary-color text-white' : 'mr-auto bg-gray-200 text-text-primary'}`;
        msgDiv.textContent = text;
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    if (chatToggle && chatWidget) {
        chatToggle.addEventListener('click', () => {
            chatWidget.classList.toggle('open');
        });
    }

    if (chatForm) {
        chatForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const text = (chatInput.value || '').trim();
            if (!text) return;
            appendMessage('user', text);
            history.push({ role: 'user', content: text });
            chatInput.value = '';
            
            // NOTE: This URL is for a separate Python server (localhost:8000). 
            // The user must ensure this server is running and configured correctly.
            try {
                const res = await fetch('http://localhost:8000/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: text, history })
                });
                const data = await res.json();
                const reply = data.reply || '...';
                appendMessage('assistant', reply);
                history.push({ role: 'assistant', content: reply });
            } catch (err) {
                appendMessage('assistant', 'Connection error. Is the server running on port 8000?');
            }
        });
    }
}