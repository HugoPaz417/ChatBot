const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 3000; // IMPORTANTE: Usar variable de entorno

const DATA_FILE = path.join(__dirname, 'chats.json');
const TRAIN_FILE = path.join(__dirname, '0train.txt');

// CORREGIDO: Iframes de Tenor específicos que me diste
const gifs = {
  default: "https://tenor.com/embed/13622051892926682619", // Ado chando
  insult: "https://tenor.com/embed/16150872697915744919", // Jerry riendo
  // insult: "https://tenor.com/embed/10813048834341013410", // Alternativo: perrito temblando
  thanks: "https://tenor.com/embed/104275393464880095", // Gato y perro bailando
  // thanks: "https://tenor.com/embed/16435335956387921912", // Alternativo: gato blanco bailando
  compliment: "https://tenor.com/embed/12784238883708970724" // Dancin
};

app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Cargar o inicializar chats.json
function loadChats() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify([] , null, 2), 'utf8');
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw || '[]');
  } catch (e) {
    console.error('Error cargando chats:', e);
    return [];
  }
}

function saveChats(chats) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(chats, null, 2), 'utf8');
}

// Cargar entrenamiento desde 0train.txt (formato JSON)
function loadTraining() {
  try {
    if (!fs.existsSync(TRAIN_FILE)) return { intents: [] };
    const raw = fs.readFileSync(TRAIN_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error cargando training:', e);
    return { intents: [] };
  }
}

let trainingData = loadTraining();

// Función para encontrar la mejor coincidencia
function findBestMatch(userInput) {
  const input = userInput.toLowerCase().trim();
  
  // Detectar tipos especiales de mensajes
  if (isGreeting(input)) {
    return {
      intent: 'Saludo',
      responses: [
        { 
          text: "¡Hola! Bienvenido al sistema de apuestas. ¿En qué puedo ayudarte hoy?",
          image: "https://i.pinimg.com/736x/2f/61/38/2f6138af053a8e44932501c402f3f648.jpg",
          gif: gifs.default
        }
      ]
    };
  }
  
  if (isFarewell(input)) {
    return {
      intent: 'Despedida',
      responses: [
        { 
          text: "¡Hasta luego! Que tengas un buen día y disfrutes de tus apuestas.",
          image: "https://i.pinimg.com/736x/2f/61/38/2f6138af053a8e44932501c402f3f648.jpg",
          gif: gifs.default
        }
      ]
    };
  }
  
  if (isThanks(input)) {
    return {
      intent: 'Agradecimiento',
      responses: [
        { 
          text: "¡De nada! Estoy aquí para ayudarte. ¿Necesitas algo más?",
          image: "https://i.pinimg.com/736x/76/db/a1/76dba1a92cdc6b51a056be9586e4e553.jpg",
          gif: gifs.thanks
        }
      ]
    };
  }
  
  if (isCompliment(input)) {
    return {
      intent: 'Halago',
      responses: [
        { 
          text: "¡Gracias! Me alegra poder ayudarte.",
          image: "https://i.pinimg.com/736x/fd/cf/51/fdcf5191fd8707b9cdc0b8de3c738d77.jpg",
          gif: gifs.compliment
        }
      ]
    };
  }
  
  if (isInsult(input)) {
    return {
      intent: 'Insulto',
      responses: [
        { 
          text: "Lamento que te sientas así. Estoy aquí para ayudarte de la mejor manera posible.",
          image: "https://i.pinimg.com/originals/f0/2f/2a/f02f2aa2129a2f0e0a7ecc465c766b54.jpg",
          gif: gifs.insult
        }
      ]
    };
  }

  // Buscar en las intenciones de entrenamiento
  let bestMatch = null;
  let highestScore = 0;

  for (const intent of trainingData.intents || []) {
    for (const phrase of intent.trainingPhrases || []) {
      const trainingText = phrase.parts[0].text.toLowerCase();
      const score = calculateSimilarity(input, trainingText);
      
      if (score > highestScore && score > 0.3) {
        highestScore = score;
        bestMatch = {
          intent: intent.name,
          responses: intent.responses.map(r => ({ 
            text: r.text, 
            image: null,
            gif: gifs.default
          }))
        };
      }
    }
  }

  return bestMatch;
}

// Funciones de detección de intenciones especiales
function isGreeting(text) {
  const greetings = ['hola', 'buenos días', 'buenas tardes', 'buenas noches', 'hey', 'hi', 'hello', 'qué tal'];
  return greetings.some(greet => text.includes(greet));
}

function isFarewell(text) {
  const farewells = ['adiós', 'chao', 'hasta luego', 'nos vemos', 'bye', 'hasta pronto'];
  return farewells.some(farewell => text.includes(farewell));
}

function isThanks(text) {
  const thanks = ['gracias', 'thank you', 'thanks', 'te lo agradezco', 'mil gracias'];
  return thanks.some(thank => text.includes(thank));
}

function isCompliment(text) {
  const compliments = ['buen trabajo', 'excelente', 'genial', 'increíble', 'fantástico', 'maravilloso', 'eres bueno', 'bien hecho'];
  return compliments.some(compliment => text.includes(compliment));
}

function isInsult(text) {
  const insults = ['idiota', 'estúpido', 'tonto', 'inútil', 'no sirves', 'eres malo', 'pésimo', 'eres un incompetente'];
  return insults.some(insult => text.includes(insult));
}

// Función de similitud de texto simple
function calculateSimilarity(str1, str2) {
  const words1 = str1.split(' ');
  const words2 = str2.split(' ');
  const commonWords = words1.filter(word => words2.includes(word));
  return commonWords.length / Math.max(words1.length, words2.length);
}

// Endpoint para debug/ver training
app.get('/api/training', (req, res) => {
  res.json(trainingData);
});

// Listar chats
app.get('/api/chats', (req, res) => {
  res.json(loadChats());
});

// Crear nuevo chat
app.post('/api/chats', (req, res) => {
  const chats = loadChats();
  const id = Date.now().toString();
  const newChat = {
    id,
    name: req.body?.name || `Chat ${new Date().toLocaleString()}`,
    createdAt: new Date().toISOString(),
    messages: [],
    customResponses: {}
  };
  chats.unshift(newChat);
  saveChats(chats);
  res.json(newChat);
});

// Añadir mensaje a chat y obtener respuesta bot
app.post('/api/chats/:id/message', (req, res) => {
  const { id } = req.params;
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Falta text' });

  const chats = loadChats();
  const chat = chats.find(c => c.id === id);
  if (!chat) return res.status(404).json({ error: 'Chat no encontrado' });

  const userMsg = { sender: 'user', text, time: new Date().toISOString() };
  chat.messages.push(userMsg);

  // Buscar respuesta personalizada en este chat
  const key = text.toLowerCase().trim();
  let botResponses = [];
  let currentGif = gifs.default;

  if (chat.customResponses && chat.customResponses[key]) {
    botResponses.push({ 
      sender: 'bot', 
      text: chat.customResponses[key], 
      time: new Date().toISOString(), 
      source: 'custom'
    });
  } else {
    // Buscar la mejor coincidencia en el entrenamiento
    const match = findBestMatch(text);
    
    if (match && match.responses) {
      for (const response of match.responses) {
        botResponses.push({ 
          sender: 'bot', 
          text: response.text, 
          time: new Date().toISOString(), 
          source: 'training',
          image: response.image
        });
        // Usar el GIF específico si está definido
        if (response.gif && response.gif !== gifs.default) {
          currentGif = response.gif;
        }
      }
    } else {
      // fallback
      botResponses.push({ 
        sender: 'bot', 
        text: "No tengo una respuesta preparada para eso. ¿Puedes reformular tu pregunta?", 
        time: new Date().toISOString(), 
        source: 'fallback'
      });
    }
  }

  for (const response of botResponses) {
    chat.messages.push(response);
  }

  saveChats(chats);
  res.json({ 
    messages: chat.messages,
    currentGif: currentGif
  });
});

// Agregar o modificar respuesta personalizada para un chat
app.post('/api/chats/:id/custom', (req, res) => {
  const { id } = req.params;
  const { key, response } = req.body;
  if (!key || !response) return res.status(400).json({ error: 'Falta key o response' });

  const chats = loadChats();
  const chat = chats.find(c => c.id === id);
  if (!chat) return res.status(404).json({ error: 'Chat no encontrado' });

  chat.customResponses = chat.customResponses || {};
  chat.customResponses[key.toLowerCase().trim()] = response;
  saveChats(chats);
  res.json({ ok: true });
});
app.delete('/api/chats/:id', (req, res) => {
  const { id } = req.params;
  const chats = loadChats();
  const chatIndex = chats.findIndex(c => c.id === id);
  
  if (chatIndex === -1) {
    return res.status(404).json({ error: 'Chat no encontrado' });
  }
  
  // Eliminar el chat del array
  chats.splice(chatIndex, 1);
  saveChats(chats);
  
  res.json({ ok: true, message: 'Chat eliminado correctamente' });
});
// Servir index
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`🚀 Chatbot desplegado en Heroku`);
  console.log(`📍 Puerto: ${port}`);
  console.log(`🌐 Accesible desde cualquier dispositivo`);
});