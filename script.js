const api = {
  chats: '/api/chats',
  custom: (id) => `/api/chats/${id}/custom`,
  msg: (id) => `/api/chats/${id}/message`
};

let currentChat = null;
let gifTimeout = null;
let chatToDelete = null; // NUEVO: Para almacenar el chat a eliminar

const nodes = {
  chatsList: document.getElementById('chatsList'),
  createChatBtn: document.getElementById('createChatBtn'),
  createFromEmpty: document.getElementById('createFromEmpty'),
  chatTitle: document.getElementById('chatTitle'),
  messages: document.getElementById('messages'),
  messageForm: document.getElementById('messageForm'),
  messageInput: document.getElementById('messageInput'),
  chatArea: document.getElementById('chatArea'),
  gifDisplay: document.getElementById('gifDisplay'),
  suggestedQuestions: document.getElementById('suggestedQuestions'),
  questionsGrid: document.getElementById('questionsGrid'),
  deleteModal: document.getElementById('deleteModal'), // NUEVO
  confirmDelete: document.getElementById('confirmDelete'), // NUEVO
  cancelDelete: document.getElementById('cancelDelete') // NUEVO
};

// NUEVO: SVG del icono de basurero
const deleteIconSVG = `
  <svg class="delete-icon" viewBox="0 0 24 24">
    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
  </svg>
`;

const suggestedQuestions = [
  "¿Cómo hago una apuesta?",
  "¿Qué deportes puedo apostar?",
  "¿Cómo quedó el partido de fútbol?",
  "¿Tienes promociones o bonos?",
  "¿A qué hora cierran las apuestas?",
  "¿Puedo apostar en partidos en vivo?",
  "¿Cómo veo mis apuestas realizadas?",
  "¿Qué tipos de apuestas hay?",
  "¿Puedo cambiar una apuesta después de hacerla?",
  "¿Hay límite de dinero para apostar?"
];

// NUEVO: Función para eliminar chat
async function deleteChat(chatId) {
  try {
    const res = await fetch(`/api/chats/${chatId}`, {
      method: 'DELETE'
    });
    
    if (res.ok) {
      // Si el chat eliminado era el actual, limpiar la vista
      if (currentChat && currentChat.id === chatId) {
        currentChat = null;
        showEmpty(true);
      }
      await refreshList();
    } else {
      console.error('Error eliminando chat');
    }
  } catch (error) {
    console.error('Error eliminando chat:', error);
  }
}

// NUEVO: Función para mostrar modal de confirmación
function showDeleteConfirmation(chatId, chatName) {
  chatToDelete = chatId;
  nodes.deleteModal.classList.remove('hidden');
}

// NUEVO: Función para ocultar modal de confirmación
function hideDeleteConfirmation() {
  chatToDelete = null;
  nodes.deleteModal.classList.add('hidden');
}

function showSuggestedQuestions() {
  if (!nodes.questionsGrid) return;
  
  nodes.questionsGrid.innerHTML = '';
  
  const randomQuestions = [...suggestedQuestions]
    .sort(() => Math.random() - 0.5)
    .slice(0, 6);
  
  randomQuestions.forEach(question => {
    const chip = document.createElement('button');
    chip.className = 'question-chip';
    chip.textContent = question;
    chip.onclick = () => sendSuggestedQuestion(question);
    nodes.questionsGrid.appendChild(chip);
  });
  
  nodes.suggestedQuestions.classList.remove('hidden');
}

function hideSuggestedQuestions() {
  if (nodes.suggestedQuestions) {
    nodes.suggestedQuestions.classList.add('hidden');
  }
}

async function sendSuggestedQuestion(question) {
  if (!currentChat) return;
  
  nodes.messageInput.value = question;
  await onSend(new Event('submit'));
}

function changeGif(gifUrl, duration = 8000) {
  if (nodes.gifDisplay) {
    nodes.gifDisplay.src = gifUrl;
    
    if (gifTimeout) {
      clearTimeout(gifTimeout);
    }
    
    gifTimeout = setTimeout(() => {
      resetToDefaultGif();
    }, duration);
  }
}

function resetToDefaultGif() {
  if (nodes.gifDisplay) {
    nodes.gifDisplay.src = "https://tenor.com/embed/13622051892926682619";
  }
}

async function fetchChats(){
  const res = await fetch(api.chats);
  return res.json();
}

function renderChats(chats){
  nodes.chatsList.innerHTML = '';
  if (chats.length === 0){
    nodes.chatsList.innerHTML = '<div style="color:var(--muted);">No hay chats</div>';
    showEmpty(true);
    return;
  }
  showEmpty(false);
  
  for (const c of chats){
    const div = document.createElement('div');
    div.className = 'chatItem' + (currentChat && currentChat.id === c.id ? ' active' : '');
    
    // NUEVO: Contenido del chat con botón de eliminar
    div.innerHTML = `
      <div class="chatItem-content">${c.name}</div>
      <button class="delete-chat-btn" title="Eliminar chat">
        ${deleteIconSVG}
      </button>
    `;
    
    // Click en el chat para abrir
    div.onclick = (e) => {
      // Evitar que el click en el basurero abra el chat
      if (!e.target.closest('.delete-chat-btn')) {
        openChat(c.id);
      }
    };
    
    // NUEVO: Click en el basurero para eliminar
    const deleteBtn = div.querySelector('.delete-chat-btn');
    deleteBtn.onclick = (e) => {
      e.stopPropagation(); // Evitar que se abra el chat
      showDeleteConfirmation(c.id, c.name);
    };
    
    nodes.chatsList.appendChild(div);
  }
}

function showEmpty(state){
  const emptyBox = document.getElementById('emptyBox');
  if (state){
    emptyBox.style.display = 'block';
    nodes.messages.classList.add('hidden');
    nodes.messageForm.classList.add('hidden');
    nodes.suggestedQuestions.classList.add('hidden');
    nodes.chatTitle.textContent = 'No hay chats activos';
  } else {
    emptyBox.style.display = 'none';
    nodes.messages.classList.remove('hidden');
    nodes.messageForm.classList.remove('hidden');
    showSuggestedQuestions();
  }
}

async function init(){
  nodes.createChatBtn.onclick = createChat;
  nodes.createFromEmpty.onclick = createChat;
  nodes.messageForm.onsubmit = onSend;
  
  // NUEVO: Event listeners para el modal de eliminación
  nodes.confirmDelete.onclick = async () => {
    if (chatToDelete) {
      await deleteChat(chatToDelete);
      hideDeleteConfirmation();
    }
  };
  
  nodes.cancelDelete.onclick = hideDeleteConfirmation;
  
  // Cerrar modal haciendo click fuera del contenido
  nodes.deleteModal.onclick = (e) => {
    if (e.target === nodes.deleteModal) {
      hideDeleteConfirmation();
    }
  };
  
  resetToDefaultGif();
  await refreshList();
}

async function refreshList(){
  const chats = await fetchChats();
  renderChats(chats);
  if (!currentChat && chats.length) openChat(chats[0].id);
}

async function createChat(){
  const res = await fetch(api.chats, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({}) });
  const chat = await res.json();
  currentChat = chat;
  await refreshList();
  openChat(chat.id);
}

async function openChat(id){
  const chats = await fetchChats();
  const chat = chats.find(c => c.id === id);
  if (!chat) return;
  currentChat = chat;
  nodes.chatTitle.textContent = chat.name;
  renderChats(chats);
  renderMessages(chat.messages);
  showEmpty(false);
}

function renderMessages(messages = []){
  nodes.messages.innerHTML = '';
  for (const m of messages){
    const div = document.createElement('div');
    div.className = 'bubble ' + (m.sender === 'user' ? 'user' : 'bot');
    
    let content = `<div>${escapeHtml(m.text)}</div>`;
    
    if (m.image) {
      content += `<div style="margin-top: 8px;"><img src="${m.image}" alt="Respuesta" style="max-width: 200px; border-radius: 8px;"></div>`;
    }
    
    content += `<div class="small">${new Date(m.time).toLocaleString()}</div>`;
    
    div.innerHTML = content;
    nodes.messages.appendChild(div);
  }
  nodes.messages.scrollTop = nodes.messages.scrollHeight;
}

function escapeHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

async function onSend(e){
  e.preventDefault();
  const text = nodes.messageInput.value.trim();
  if (!text || !currentChat) return;
  nodes.messageInput.value = '';
  
  hideSuggestedQuestions();
  
  const userMsg = { sender: 'user', text, time: new Date().toISOString() };
  if (!currentChat.messages) currentChat.messages = [];
  currentChat.messages.push(userMsg);
  renderMessages(currentChat.messages);
  
  try {
    const res = await fetch(api.msg(currentChat.id), {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    currentChat.messages = data.messages;
    
    if (data.currentGif) {
      changeGif(data.currentGif, 8000);
    }
    
    renderMessages(currentChat.messages);
    
    setTimeout(() => {
      showSuggestedQuestions();
    }, 500);
    
    await refreshList();
  } catch (error) {
    console.error('Error enviando mensaje:', error);
    showSuggestedQuestions();
  }
}

// Inicializar
init();