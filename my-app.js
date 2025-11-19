import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mail, Compass, Users, User, ArrowLeft, Send, Search, Sparkles, LogOut, CheckCircle, XCircle, Globe, Zap, MessageSquare, PlusCircle, Maximize2, Hash, MapPin, Clock, Heart, Trash2 } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot, collection, query, where, addDoc, serverTimestamp, orderBy, getDoc } from 'firebase/firestore';

// --- CONFIGURACIÓN DE FIREBASE Y GLOBALES ---
// Global variables are injected by the Canvas environment.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Gemini API Key (empty string for Canvas injection)
const apiKey = "";
const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

// Brand Colors (from LOOP-STARTUP.pdf, Page 3)
const colors = {
  primary: '#5D3C86', // Dark Purple (General Text, Header)
  malva: '#9E6CBF',   // Malva: Serenity, mystery
  turquesa: '#4FC3C7', // Turquesa: Balance, equilibrium
  orange: '#FF8C00',  // Orange: Energy, movement, creativity (Main CTA)
  yellow: '#FFD700', // Yellow: Nostalgia, happy memories (Accents)
  background: '#F7F7F9', // Light Background
};

// Icono Logo 'L' de LOOP (Custom SVG based on brand colors)
const LoopLogo = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Malva - Left Curve */}
    <path d="M40 95 C 40 95, 20 80, 20 50 C 20 20, 40 5, 40 5" stroke={colors.malva} strokeWidth="15" strokeLinecap="round"/>
    {/* Orange - Right Curve */}
    <path d="M40 5 C 40 5, 80 5, 80 50 C 80 95, 40 95, 40 95" stroke={colors.orange} strokeWidth="15" strokeLinecap="round"/>
    {/* Turquesa - Middle Line */}
    <path d="M5 50 L 40 50" stroke={colors.turquesa} strokeWidth="15" strokeLinecap="round"/>
    {/* Yellow - Bottom Cap (Small accent) */}
    <path d="M20 95 C 20 95, 50 95, 50 95" stroke={colors.yellow} strokeWidth="15" strokeLinecap="round"/>
    <circle cx="40" cy="50" r="20" fill="transparent"/>
  </svg>
);

// --- Componente de Navegación (BottomNav) ---
const BottomNav = ({ activePage, onNavigate }) => {
  const navItems = [
    { name: 'Home', icon: Users, page: 'home' },
    { name: 'Correo', icon: Mail, page: 'mail' },
    { name: 'Mundo', icon: Compass, page: 'world' },
    { name: 'Perfil', icon: User, page: 'profile' },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-[0_-4px_10px_rgba(0,0,0,0.1)] z-50 flex justify-around p-1.5 md:p-2 max-w-xl mx-auto rounded-t-2xl">
      {navItems.map((item) => {
        const isActive = activePage === item.page;
        const Icon = item.icon;
        return (
          <button
            key={item.page}
            onClick={() => onNavigate(item.page)}
            className={`flex flex-col items-center p-2 rounded-xl transition-all duration-300 w-1/5 ${
              isActive 
                ? 'shadow-lg text-white transform scale-105' 
                : 'text-gray-500 hover:text-primary hover:bg-gray-50'
            }`}
            style={{ backgroundColor: isActive ? colors.orange : 'transparent' }}
          >
            <Icon className="w-6 h-6" />
            <span className="text-xs font-semibold mt-0.5 truncate">{item.name}</span>
          </button>
        );
      })}
    </div>
  );
};

// --- Componente de Perfil de Usuario (Vista) ---
const ProfileView = ({ userProfile, userId, onLogout }) => {
  return (
    <div className={`flex flex-col items-center p-6 min-h-screen`} style={{ backgroundColor: colors.background }}>
      <h1 className="text-3xl font-extrabold mb-2" style={{ color: colors.primary }}>Mi Perfil LOOP</h1>
      <p className="text-sm text-gray-500 mb-6 flex items-center">
        <Hash className="w-3 h-3 mr-1 text-malva" />
        ID de Sesión: <span className="font-mono text-xs break-all ml-1" style={{ color: colors.orange }}>{userId}</span>
      </p>

      <div className="w-32 h-32 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden mb-6 border-4 shadow-xl" style={{ borderColor: colors.turquesa }}>
        {/* Placeholder de Avatar (Placeholder for "crea tu propio avatar." from Page 10) */}
        <User className="w-16 h-16 text-gray-500" />
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-2xl w-full max-w-sm space-y-4">
        <h2 className="text-xl font-bold border-b pb-2" style={{ color: colors.primary, borderColor: colors.background }}>Información Esencial</h2>
        <ProfileDetail label="Nombre" value={userProfile?.name || 'Invitado LOOP'} icon={User} />
        <ProfileDetail label="País de Origen" value={userProfile?.country || 'No especificado'} icon={Globe} />
        <ProfileDetail label="Busca" value={userProfile?.lookingFor || 'No especificado'} icon={Zap} />

        <h2 className="text-xl font-bold border-b pb-2 pt-4" style={{ color: colors.primary, borderColor: colors.background }}>Conexiones</h2>
        <ProfileDetail label="Idioma Principal" value={userProfile?.mainLanguage || 'Español'} icon={MessageSquare} />
        <ProfileDetail label="Idiomas" value={userProfile?.languages?.join(', ') || 'No especificado'} icon={Sparkles} />
        <ProfileDetail label="Intereses" value={userProfile?.interests?.join(', ') || 'No especificado'} icon={Sparkles} />
      </div>

      <button
        onClick={onLogout}
        className="mt-10 flex items-center justify-center px-6 py-3 bg-red-500 text-white font-semibold rounded-full shadow-lg hover:bg-red-600 transition duration-300 transform hover:scale-[1.02]"
      >
        <LogOut className="w-5 h-5 mr-2" />
        Cerrar Sesión
      </button>
    </div>
  );
};

// Componente auxiliar para registro
const ProfileDetail = ({ label, value, icon: Icon }) => (
  <div className="flex items-start justify-between">
    <div className="flex items-center text-gray-600 font-medium">
      <Icon className="w-4 h-4 mr-2" style={{ color: colors.malva }} />
      {label}:
    </div>
    <span className="text-gray-800 text-right font-semibold break-words max-w-[60%]">{value}</span>
  </div>
);

// --- Componente de Registro (Onboarding) ---
const RegisterView = ({ db, auth }) => {
  const [formData, setFormData] = useState({
    name: '',
    country: '',
    languages: '', // Comma-separated string
    interests: '', // Comma-separated string
    lookingFor: '',
  });
  const [status, setStatus] = useState(null); // 'loading', 'success', 'error'

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const isFormValid = Object.values(formData).every(val => val.trim() !== '');

  const handleRegister = async () => {
    if (!isFormValid || status === 'loading') return;

    setStatus('loading');
    
    let user = auth.currentUser;
    if (!user) {
      try {
        const result = await signInAnonymously(auth);
        user = result.user;
      } catch (error) {
        console.error("Error signing in anonymously:", error);
        setStatus('error');
        return;
      }
    }

    const userId = user.uid;
    // Private collection for user profile data: artifacts/{appId}/users/{userId}/profile/data
    const userRef = doc(db, `artifacts/${appId}/users/${userId}/profile`, 'data');

    const profileData = {
      name: formData.name.trim(),
      country: formData.country.trim(),
      languages: formData.languages.split(',').map(l => l.trim().toLowerCase()).filter(l => l),
      interests: formData.interests.split(',').map(i => i.trim().toLowerCase()).filter(i => i),
      lookingFor: formData.lookingFor.trim(),
      createdAt: serverTimestamp(),
      // Save the primary language (first in the list) for translation
      mainLanguage: formData.languages.split(',').map(l => l.trim().toLowerCase()).filter(l => l)[0] || 'spanish',
    };

    try {
      await setDoc(userRef, profileData);
      setStatus('success');
    } catch (error) {
      console.error("Error saving profile to Firestore:", error);
      setStatus('error');
    }
  };

  return (
    <div className={`p-8 min-h-screen flex flex-col items-center`} style={{ backgroundColor: colors.background }}>
      <LoopLogo className="w-16 h-16 mb-4" />
      <h1 className="text-3xl font-extrabold mb-2" style={{ color: colors.primary }}>¡Bienvenido a LOOP!</h1>
      <p className="text-lg text-gray-600 mb-8 text-center">Tu red Erasmus comienza aquí.</p>

      <div className="space-y-4 w-full max-w-md bg-white p-6 rounded-3xl shadow-2xl">
        <h2 className="text-xl font-bold mb-4" style={{ color: colors.turquesa }}>Cuéntanos un poco sobre ti...</h2>
        <InputField id="name" label="Nombre" value={formData.name} onChange={handleChange} placeholder="Tu nombre o apodo" />
        <InputField id="country" label="País de Origen" value={formData.country} onChange={handleChange} placeholder="Ej: España, Alemania" />
        <InputField id="languages" label="Idiomas (separados por coma)" value={formData.languages} onChange={handleChange} placeholder="Ej: Español, Inglés, Francés" />
        <InputField id="interests" label="Intereses (separados por coma)" value={formData.interests} onChange={handleChange} placeholder="Ej: Cine, Fútbol, Viajar, Cocina" />
        <InputField id="lookingFor" label="¿Qué buscas?" value={formData.lookingFor} onChange={handleChange} placeholder="Ej: Amigos, Intercambio de idiomas" />
      </div>

      <button
        onClick={handleRegister}
        disabled={status === 'loading' || !isFormValid}
        className={`mt-8 w-full max-w-md py-4 text-white font-black text-lg rounded-full shadow-2xl transition duration-300 flex items-center justify-center ${
          (status === 'loading' || !isFormValid) ? 'bg-gray-400 cursor-not-allowed' : 'hover:bg-orange-600'
        }`}
        style={{ backgroundColor: isFormValid ? colors.orange : '#ccc' }}
      >
        {status === 'loading' ? (
          <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        ) : status === 'success' ? (
          <>
            <CheckCircle className="w-5 h-5 mr-2" />
            ¡Perfil Creado!
          </>
        ) : status === 'error' ? (
            <>
              <XCircle className="w-5 h-5 mr-2" />
              Error
            </>
          ) : (
          'Comenzar Aventura'
        )}
      </button>

      {status === 'error' && <p className="mt-4 text-red-500">Hubo un error al guardar. Revisa la consola.</p>}
    </div>
  );
};

const InputField = ({ id, label, value, onChange, placeholder, type = 'text' }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-bold text-gray-700 mb-1">
      {label}
    </label>
    <input
      type={type}
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full px-4 py-3 border border-gray-300 rounded-xl shadow-inner focus:ring-2 transition duration-150"
      style={{ borderColor: '#ccc', '--tw-ring-color': colors.turquesa }}
    />
  </div>
);

// --- Funciones del LLM (Generación y Traducción) ---

// Retries config
const MAX_RETRIES = 3;
const BASE_DELAY = 1000;

/**
 * Executes a fetch request with exponential backoff for retries.
 * @param {string} url - The API URL.
 * @param {Object} options - Fetch options (method, headers, body).
 * @returns {Promise<Object>} The JSON response body.
 */
const fetchWithRetry = async (url, options) => {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        // If it's a 429 or 5xx error, retry. Otherwise, throw.
        if (response.status === 429 || response.status >= 500) {
          throw new Error(`Server error: ${response.status}`);
        }
        // For other client errors (4xx), stop and throw
        throw new Error(`Client error: ${response.status}`);
      }
      return response.json();
    } catch (error) {
      if (attempt === MAX_RETRIES - 1) {
        // Last attempt, re-throw the error
        throw error;
      }
      // Exponential backoff delay
      const delay = BASE_DELAY * Math.pow(2, attempt) + Math.random() * 500;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};


/**
 * Genera un Icebreaker (rompehielos) basado en los intereses del usuario.
 * @param {string} userName - Name of the Loopster.
 * @param {string[]} interests - Interests of the Loopster (e.g., ['Cine', 'Viajar']).
 * @returns {string} Icebreaker message.
 */
const generateIcebreaker = async (userName, interests) => {
  const primaryInterest = interests && interests.length > 0 ? interests[0] : 'conexiones Erasmus';
  const prompt = `Actúa como un estudiante Erasmus divertido y creativo. Crea un mensaje corto (máximo 15 palabras) y simpático para iniciar una conversación con ${userName}. El mensaje debe ser un rompehielos (icebreaker) basado en su interés principal, que es '${primaryInterest}'. Usa lenguaje juvenil y 1-2 emojis relacionados.`;

  try {
    const responseJson = await fetchWithRetry(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    return responseJson.candidates?.[0]?.content?.parts?.[0]?.text || 'Hola, ¡me encanta tu perfil! ¿Hacemos un loop? 🚀';
  } catch (error) {
    console.error("Error generating icebreaker:", error);
    return 'Hola, ¡me encanta tu perfil! ¿Hacemos un loop? 🚀';
  }
};

/**
 * Traduce un texto al idioma objetivo.
 * @param {string} text - Text to translate.
 * @param {string} targetLanguage - Target language (e.g., 'spanish').
 * @returns {string} Translated text.
 */
const translateText = async (text, targetLanguage) => {
  const prompt = `Traduce el siguiente texto al idioma '${targetLanguage}'. Solo devuelve el texto traducido y nada más: "${text}"`;
  
  try {
    const responseJson = await fetchWithRetry(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    // Use trim() to clean up possible leading/trailing spaces/newlines from the LLM
    return responseJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || `[Error de traducción: ${text}]`;
  } catch (error) {
    console.error("Error translating text:", error);
    return `[Error de traducción: ${text}]`;
  }
};

/**
 * Genera ideas para eventos.
 * @param {string} location - Simulated location.
 * @param {string} activityType - Type of activity.
 * @returns {string} List of 3 event ideas.
 */
const generateEventIdeas = async (location, activityType) => {
  const prompt = `Eres un experto en ocio para estudiantes Erasmus. Genera 3 ideas de eventos temáticos muy creativos y atractivos para el área de '${location}'. El tema general debe ser '${activityType}'. El formato de salida DEBE ser una lista numerada (1. Idea, 2. Idea, 3. Idea). NO incluyas ninguna otra explicación o texto antes o después de la lista.`;

  try {
    const responseJson = await fetchWithRetry(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    return responseJson.candidates?.[0]?.content?.parts?.[0]?.text || 'No se pudieron generar ideas de eventos. ¡Inténtalo de nuevo!';
  } catch (error) {
    console.error("Error generating event ideas:", error);
    return 'No se pudieron generar ideas de eventos. ¡Inténtalo de nuevo!';
  }
};


// --- Vistas de la Aplicación ---

// Componente de la Tarjeta de Conexión (Connect Card)
const ConnectCard = ({ person, onAction }) => {
    const [icebreaker, setIcebreaker] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    
    // Only use the first interest for a focused prompt
    const handleGenerateIcebreaker = async () => {
      setIsLoading(true);
      setIcebreaker(null);
      // Gemini LLM Call: Generate Icebreaker
      const message = await generateIcebreaker(person.name, person.interests);
      setIcebreaker(message);
      setIsLoading(false);
    };

    const Tag = ({ children, bgColor }) => (
        <span className={`inline-block text-xs font-semibold px-3 py-1 rounded-full text-white shadow-md`} style={{ backgroundColor: bgColor }}>
          {children}
        </span>
      );

    return (
      <div className="flex flex-col items-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm md:max-w-md overflow-hidden transition-all duration-500">
            <div className="relative h-64 md:h-80 bg-gray-100 flex items-center justify-center">
                {/* Dynamic Placeholder Image using the person's name initial */}
                <div className="absolute inset-0 bg-center bg-cover opacity-30" 
                    style={{ backgroundImage: `url(https://placehold.co/400x400/${colors.malva.slice(1)}/${colors.turquesa.slice(1)}?text=${person.name.charAt(0)})` }}>
                </div>
                <div className="absolute inset-0 flex flex-col justify-end p-6 bg-gradient-to-t from-black/60 to-transparent">
                    <h2 className="text-4xl font-extrabold text-white leading-tight">{person.name}, {person.age}</h2>
                    <p className="text-base text-white/90 flex items-center">
                        <MapPin className="w-4 h-4 mr-1" style={{ color: colors.yellow }} />
                        {person.city}, {person.country}
                    </p>
                </div>
            </div>
            <div className="p-5">
                <div className="flex flex-wrap gap-2 mb-4">
                    <Tag bgColor={colors.turquesa}>{person.interests[0]}</Tag>
                    <Tag bgColor={colors.orange}>{person.interests[1]}</Tag>
                    {person.interests.length > 2 && <Tag bgColor={colors.malva}>+{person.interests.length - 2}</Tag>}
                </div>

                <p className="text-gray-700 mb-4 text-sm">
                    {person.bio || "¡Hola! Soy un Loopster buscando hacer nuevas amistades y practicar idiomas. ¡Dale Loop si te apetece un café!"}
                </p>

                <button 
                    onClick={handleGenerateIcebreaker}
                    disabled={isLoading}
                    className={`w-full py-3 text-white font-black rounded-full text-sm shadow-xl transition duration-300 flex items-center justify-center ${isLoading ? 'opacity-70 cursor-wait' : 'hover:shadow-2xl hover:opacity-95'}`}
                    style={{ backgroundColor: colors.primary }}
                >
                    {isLoading ? (
                    <svg className="animate-spin h-5 w-5 text-white mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    ) : (
                    <>
                        <Sparkles className='w-4 h-4 mr-2' />
                        Generar Icebreaker ✨
                    </>
                    )}
                </button>
                
                {icebreaker && (
                    <div className="mt-4 p-4 rounded-xl border-l-4 shadow-inner flex items-center" style={{ backgroundColor: colors.yellow + '10', borderColor: colors.yellow }}>
                        <MessageSquare className="w-5 h-5 mr-3" style={{ color: colors.yellow }} />
                        <p className="text-sm font-medium text-gray-800 italic leading-snug">{icebreaker}</p>
                    </div>
                )}
            </div>
        </div>
        {/* Action Buttons */}
        <div className="flex justify-center mt-6 space-x-6 w-full max-w-sm">
            <button 
                onClick={() => onAction('skip')}
                className="p-4 rounded-full bg-white shadow-xl hover:shadow-2xl transition transform hover:scale-110"
                style={{ color: '#E91E63' }} // Reddish pink for skip/X
                title="Saltar"
            >
                <Trash2 className='w-8 h-8 md:w-10 md:h-10' />
            </button>
            <button 
                onClick={() => onAction('loop')}
                className="p-5 rounded-full bg-white shadow-xl hover:shadow-2xl transition transform hover:scale-110"
                style={{ backgroundColor: colors.turquesa, color: 'white' }}
                title="Hacer Loop"
            >
                <Heart className='w-8 h-8 md:w-10 md:h-10 fill-white' />
            </button>
        </div>
      </div>
    );
  };

// Vista de Conexiones (Home) - Implementación del "Swipe"
const HomeView = ({ userProfile }) => {
    // Simulated data for other users
    const initialPeople = [
        { id: 'p1', name: 'Ana', age: 22, city: 'Dublín', country: 'Irlanda', interests: ['Arte', 'Moda', 'Idiomas'], bio: 'Estudiante de Historia del Arte, busco gente para ir a museos y practicar francés.' },
        { id: 'p2', name: 'Marco', age: 24, city: 'Berlín', country: 'Alemania', interests: ['Música', 'Cine', 'Viajar'], bio: 'Amante del techno y los documentales. ¿Quién se apunta a un viaje rápido de fin de semana?' },
        { id: 'p3', name: 'Chloé', age: 20, city: 'París', country: 'Francia', interests: ['Cocina', 'Fotografía', 'Gaming'], bio: 'Me encanta cocinar postres franceses. Siempre lista para una sesión de fotos o una partida de Valorant.' },
        { id: 'p4', name: 'Diego', age: 23, city: 'Roma', country: 'Italia', interests: ['Historia', 'Fútbol', 'Cervezas'], bio: 'Apasionado por la historia romana y el fútbol (Forza Roma!). Buscando compañeros para ver partidos.' },
        { id: 'p5', name: 'Sara', age: 21, city: 'Ámsterdam', country: 'Países Bajos', interests: ['Yoga', 'Libros', 'Naturaleza'], bio: 'Necesito un compañero de yoga. ¡Adoro las librerías viejas y las caminatas por el campo!' },
    ];

    const [people, setPeople] = useState(initialPeople);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [statusMessage, setStatusMessage] = useState(null); // Feedback message (e.g., "Hiciste Loop con Ana!")

    const currentPerson = people[currentIndex];

    // Function to handle Skip or Loop action
    const handleAction = (action) => {
        if (!currentPerson) return;
        
        let message;
        if (action === 'loop') {
            message = `¡LOOP! Le has enviado una solicitud a ${currentPerson.name}.`;
            // TODO: In a real app, save the "Like" interaction to Firestore
        } else {
            message = `Has saltado a ${currentPerson.name}. ¡Siguiente!`;
            // TODO: In a real app, save the "Skip" interaction to Firestore
        }
        
        setStatusMessage(message);
        setTimeout(() => setStatusMessage(null), 2000); // Hide message after 2 seconds

        // Move to the next person
        setCurrentIndex(prevIndex => (prevIndex + 1));
    };

    const handleRestart = () => {
        setPeople(initialPeople);
        setCurrentIndex(0);
        setStatusMessage('¡Tarjetas reiniciadas! Nueva ronda de Loops.');
        setTimeout(() => setStatusMessage(null), 2000);
    }


    return (
        <div className={`p-4 pt-6 min-h-screen flex flex-col items-center`} style={{ backgroundColor: colors.background }}>
            <h1 className="text-3xl font-extrabold mb-2" style={{ color: colors.primary }}>¡Hola, {userProfile?.name.split(' ')[0] || 'Loopster'}!</h1>
            <p className="text-gray-600 mb-6 flex items-center text-lg"><Sparkles className='w-5 h-5 mr-2' style={{ color: colors.orange }} /> Conexiones para ti:</p>

            <div className="relative w-full max-w-md">
                {statusMessage && (
                    <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-4 py-2 rounded-full shadow-lg z-30 transition-all duration-300">
                        {statusMessage}
                    </div>
                )}
                
                {currentPerson ? (
                    <ConnectCard person={currentPerson} onAction={handleAction} />
                ) : (
                    <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-sm flex flex-col items-center text-center">
                        <Users className="w-12 h-12 mb-4" style={{ color: colors.malva }} />
                        <h2 className="text-xl font-bold mb-2" style={{ color: colors.primary }}>¡Has visto a todos!</h2>
                        <p className="text-gray-600 mb-6">Vuelve más tarde o reinicia la lista para verlos de nuevo.</p>
                        <button
                            onClick={handleRestart}
                            className={`px-6 py-3 text-white font-semibold rounded-full shadow-lg transition duration-300 hover:bg-orange-600`}
                            style={{ backgroundColor: colors.orange }}
                        >
                            Reiniciar Lista
                        </button>
                    </div>
                )}
            </div>

            <div className="h-4"></div>
        </div>
    );
};

// Vista de Correo (Mail/Chat)
const MailView = ({ db, userId, userProfile }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  // Target user is hardcoded for demo, but chat persistence works
  const [targetUser, setTargetUser] = useState({ id: 'USER_DEMO_ID', name: 'Loopster Demo', mainLanguage: 'english' });
  const messagesEndRef = useRef(null);

  // Auto-scroll to the bottom of the messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const getChatCollectionRef = (u1, u2) => {
    // Naming convention: sort IDs for a unique collection
    const chatID = [u1, u2].sort().join('_');
    // Public collection for chat data: artifacts/{appId}/public/data/chats/{chatID}/messages
    return collection(db, `artifacts/${appId}/public/data/chats/${chatID}/messages`);
  };

  useEffect(() => {
    if (!db || !userId || userId === 'anonymous') {
      setMessages([{id: 'demo', senderId: targetUser.id, text: "Welcome to LOOP! I am your demo chat friend. Press the globe icon to see instant translation in action. This feature is powered by the Gemini LLM.", timestamp: new Date()}]);
      return;
    }

    const messagesRef = getChatCollectionRef(userId, targetUser.id);
    // Order by timestamp to get messages in chronological order
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMessages(msgs);
    }, (error) => {
      console.error("Error listening for messages:", error);
    });

    return () => unsubscribe();
  }, [db, userId, targetUser.id]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !db || !userId || userId === 'anonymous') return;

    const messagesRef = getChatCollectionRef(userId, targetUser.id);

    try {
      await addDoc(messagesRef, {
        senderId: userId,
        text: newMessage.trim(),
        timestamp: serverTimestamp(),
        // Store the sender's language (simulated, ideally detected or set)
        language: userProfile?.mainLanguage || 'spanish', 
      });
      setNewMessage('');
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const MessageBubble = ({ message }) => {
    const isCurrentUser = message.senderId === userId;
    const time = message.timestamp?.toDate ? message.timestamp.toDate() : new Date(); // Fallback for messages without timestamp
    const timeString = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const [translatedText, setTranslatedText] = useState(null);
    const [isTranslating, setIsTranslating] = useState(false);

    const handleTranslate = async () => {
      if (isTranslating) return;

      if (translatedText) {
        setTranslatedText(null); // Toggle back to original
        return;
      }

      setIsTranslating(true);
      const targetLang = userProfile?.mainLanguage || 'spanish';
      
      // Gemini LLM Call: Translate Text
      const translation = await translateText(message.text, targetLang);
      setTranslatedText(translation);
      setIsTranslating(false);
    };

    // Check if translation is needed (not current user AND target language is different from message language)
    const needsTranslation = (!isCurrentUser || message.id === 'demo') && (message.language !== userProfile?.mainLanguage || message.id === 'demo');

    return (
      <div className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'} mb-3`}>
        <div className={`max-w-[75%] px-4 py-2 rounded-2xl shadow-lg relative group ${
          isCurrentUser 
            ? `text-white rounded-br-none` 
            : `text-white rounded-tl-none`
        }`}
        style={{ 
          backgroundColor: isCurrentUser ? colors.orange : colors.malva
        }}>
          <p className="text-sm break-words">
            {translatedText ? translatedText : message.text}
          </p>

          <span className="text-xs opacity-80 mt-1 block text-right">
            {timeString}
          </span>
          
          {/* Translation Button (Visible only on others' messages or the demo message) */}
          {needsTranslation && userId !== 'anonymous' && (
            <button 
              onClick={handleTranslate}
              disabled={isTranslating}
              className="absolute -top-2 -right-2 p-1 bg-white rounded-full shadow-xl transition transform hover:scale-110"
              title={translatedText ? "Mostrar original" : `Traducir a ${userProfile?.mainLanguage || 'español'}`}
            >
              {isTranslating ? (
                <svg className="animate-spin h-3 w-3 text-gray-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <Globe className="w-3 h-3" style={{ color: colors.turquesa }}/>
              )}
            </button>
          )}

          {translatedText && (
            <div className='mt-1 pt-1 border-t border-white/50 text-xs font-semibold italic opacity-90'>
              Traducción Instantánea 🌐
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 pt-16 pb-20">
      <div className="bg-primary text-white p-4 flex items-center shadow-lg fixed top-0 w-full max-w-xl z-10" style={{ backgroundColor: colors.primary }}>
        <ArrowLeft className="w-5 h-5 mr-4 cursor-pointer opacity-0" /> {/* Hidden back button for chat aesthetic */}
        <div className="flex-grow">
          <h2 className="text-lg font-bold">Chat con {targetUser.name}</h2>
          <p className="text-xs opacity-80">Conectando Erasmus...</p>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-4 space-y-2 mt-4 mb-2">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 pt-12">
            <Mail className="w-12 h-12 mb-3" style={{ color: colors.turquesa }} />
            <p>Comienza una nueva conversación con un Loopster.</p>
          </div>
        ) : (
          messages.map(msg => <MessageBubble key={msg.id} message={msg} />)
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-white border-t border-gray-200 flex items-center fixed bottom-16 w-full max-w-xl z-20 shadow-[0_-2px_8px_rgba(0,0,0,0.05)]">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder={userId === 'anonymous' ? "Inicia sesión para chatear" : "Escribe un mensaje..."}
          className="flex-grow px-4 py-3 border border-gray-200 rounded-full focus:ring-2 transition text-sm shadow-inner"
          style={{ '--tw-ring-color': colors.turquesa }}
          disabled={userId === 'anonymous'}
        />
        <button
          onClick={sendMessage}
          disabled={!newMessage.trim() || userId === 'anonymous'}
          className="ml-3 p-3 text-white rounded-full shadow-lg transition transform hover:scale-105 disabled:bg-gray-400"
          style={{ backgroundColor: colors.turquesa }}
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

// Vista de Mundo (Exploración/Eventos)
const WorldView = () => {
  const [ideas, setIdeas] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [location, setLocation] = useState('Madrid, España');
  const [activityType, setActivityType] = useState('Intercambio Cultural');

  const events = [
    { name: "Intercambio de Idiomas", time: "Hoy, 19:00", location: "Cafetería Central", icon: MessageSquare, color: colors.turquesa },
    { name: "Tour Gratuito por la Ciudad", time: "Mañana, 10:00", location: "Ayuntamiento", icon: MapPin, color: colors.orange },
    { name: "Noche de Tapas Erasmus", time: "Sábado, 21:30", location: "Bar La Tapa", icon: Zap, color: colors.malva },
  ];

  const handleGenerateIdeas = async () => {
    setIsLoading(true);
    setIdeas(null);
    // Gemini LLM Call: Generate Event Ideas
    const generatedIdeas = await generateEventIdeas(location, activityType);
    setIdeas(generatedIdeas);
    setIsLoading(false);
  };

  return (
    <div className={`p-4 pt-6 min-h-screen`} style={{ backgroundColor: colors.background }}>
      <h1 className="text-3xl font-extrabold mb-2 flex items-center" style={{ color: colors.primary }}>
        <Globe className="w-7 h-7 mr-2" style={{ color: colors.turquesa }} />
        Mundo Erasmus
      </h1>
      <p className="text-gray-600 mb-6 text-lg">Explora eventos y oportunidades de la comunidad.</p>

      {/* Sección de Generación de Ideas con Gemini */}
      <div className="bg-white p-5 rounded-3xl shadow-2xl mb-8 border-t-4" style={{ borderColor: colors.malva }}>
        <h2 className="text-xl font-bold mb-4 flex items-center" style={{ color: colors.primary }}>
          <Maximize2 className="w-5 h-5 mr-2" style={{ color: colors.malva }} />
          Generador de Eventos ¡Flash!
        </h2>
        
        <div className="flex space-x-3 mb-4">
          <select 
            value={location} 
            onChange={(e) => setLocation(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-xl shadow-inner focus:ring-2 text-sm"
            style={{ '--tw-ring-color': colors.malquesa }}
          >
            <option>Madrid, España</option>
            <option>París, Francia</option>
            <option>Roma, Italia</option>
            <option>Dublín, Irlanda</option>
            <option>Berlín, Alemania</option>
          </select>
          <select 
            value={activityType} 
            onChange={(e) => setActivityType(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-xl shadow-inner focus:ring-2 text-sm"
            style={{ '--tw-ring-color': colors.malva }}
          >
            <option>Intercambio Cultural</option>
            <option>Aventura y Deporte</option>
            <option>Gastronomía Local</option>
            <option>Noche de Fiesta</option>
            <option>Juegos y Tecnología</option>
          </select>
        </div>
        
        <button
          onClick={handleGenerateIdeas}
          disabled={isLoading}
          className={`w-full py-3 mt-2 text-white font-black rounded-full text-lg shadow-xl transition duration-300 flex items-center justify-center ${isLoading ? 'opacity-70 cursor-wait' : 'hover:shadow-2xl hover:opacity-95'}`}
          style={{ backgroundColor: colors.malva }}
        >
          {isLoading ? (
            <svg className="animate-spin h-5 w-5 text-white mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            <>
              Generar Ideas Creativas ✨
            </>
          )}
        </button>

        {ideas && (
          <div className="mt-4 p-4 rounded-xl border-l-4 shadow-inner" style={{ backgroundColor: colors.malva + '10', borderColor: colors.malva }}>
            <h3 className="font-bold text-lg mb-1" style={{ color: colors.malva }}>Ideas Generadas:</h3>
            <pre className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed font-sans">{ideas}</pre>
          </div>
        )}
      </div>

      <h2 className="text-xl font-bold mb-3 flex items-center" style={{ color: colors.primary }}>
        <Clock className="w-5 h-5 mr-2" style={{ color: colors.orange }} />
        Próximos Eventos
      </h2>

      <div className="space-y-4">
        {events.map((event, index) => {
          const Icon = event.icon;
          return (
            <div key={index} className="bg-white p-4 rounded-2xl shadow-xl flex items-center justify-between transition duration-300 transform hover:translate-y-[-2px] hover:shadow-2xl">
              <div className="flex items-center">
                <div className="p-3 mr-4 rounded-xl shadow-inner" style={{ backgroundColor: event.color + '15' }}>
                  <Icon className="w-6 h-6" style={{ color: event.color }} />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-gray-900">{event.name}</h3>
                  <p className="text-sm text-gray-500">{event.location}</p>
                  <p className="text-xs font-bold mt-1" style={{ color: event.color }}>{event.time}</p>
                </div>
              </div>
              <button className="px-4 py-2 text-white rounded-full text-sm font-semibold shadow-md transition" style={{ backgroundColor: event.color }}>
                Asistir
              </button>
            </div>
          );
        })}
      </div>
      <div className="h-4"></div>
    </div>
  );
};

// --- Componente Principal de la Aplicación ---
const App = () => {
  const [page, setPage] = useState('home');
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [userId, setUserId] = useState(null);
  const [userProfile, setUserProfile] = useState(undefined); // undefined: loading, null: no profile exists

  // 1. Firebase Initialization and Authentication
  useEffect(() => {
    let unsubscribeAuth;
    try {
      if (!firebaseConfig.apiKey) {
        console.warn("Firebase config not available. Running in demo mode without persistence.");
        setUserId('anonymous');
        setUserProfile(null); // Force registration/demo
        return;
      }
      
      const app = initializeApp(firebaseConfig);
      const firestore = getFirestore(app);
      const authInstance = getAuth(app);
      setDb(firestore);
      setAuth(authInstance);

      // Function to authenticate
      const signInUser = async (auth) => {
        try {
          if (initialAuthToken) {
            await signInWithCustomToken(auth, initialAuthToken);
          } else {
            // Sign in anonymously if no token is provided
            await signInAnonymously(auth);
          }
        } catch (error) {
          console.error("Authentication error:", error);
        }
      };

      unsubscribeAuth = onAuthStateChanged(authInstance, (user) => {
        if (user) {
          setUserId(user.uid);
        } else {
          // Attempt sign-in if no user is found (initial load)
          signInUser(authInstance);
        }
      });

    } catch (error) {
      console.error("Error initializing Firebase:", error);
      setUserId('anonymous');
      setUserProfile(null);
    }
    return () => unsubscribeAuth && unsubscribeAuth();
  }, []);

  // 2. Load User Profile from Firestore
  useEffect(() => {
    // If not authenticated or Firebase is not initialized, set up demo profile
    if (!db || !userId || userId === 'anonymous') {
        if (userId === 'anonymous') setUserProfile({ 
            name: 'Invitado', 
            country: 'Demo', 
            languages: ['Español', 'Inglés'], 
            interests: ['Demo', 'Música'], 
            lookingFor: 'Demo',
            mainLanguage: 'spanish' 
        });
        return;
    }

    // Profile collection path: artifacts/{appId}/users/{userId}/profile/data
    const profileRef = doc(db, `artifacts/${appId}/users/${userId}/profile`, 'data');

    const unsubscribeProfile = onSnapshot(profileRef, (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile(docSnap.data());
      } else {
        setUserProfile(null); // User exists, but no profile -> register
        setPage('register');
      }
    }, (error) => {
      console.error("Error listening for profile (possible security rules issue):", error);
      setUserProfile(null);
      setPage('register');
    });

    return () => unsubscribeProfile();
  }, [db, userId]);

  // Handle logout
  const handleLogout = async () => {
    if (auth) {
      try {
        await signOut(auth);
      } catch (error) {
        console.error("Error during sign out:", error);
      }
    }
    setUserId(null);
    setUserProfile(null);
    setPage('register');
  };
  
  // --- Render Views ---

  // Initial loading state
  if (userProfile === undefined) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ backgroundColor: colors.background }}>
        <div className="flex flex-col items-center">
          <LoopLogo className="w-16 h-16 animate-spin-slow" />
          <p className="mt-4 text-xl font-semibold" style={{ color: colors.primary }}>Conectando a la red LOOP...</p>
        </div>
      </div>
    );
  }

  // Registration View if profile is null
  if (userProfile === null) {
    if (!db || !auth) {
      return (
        <div className="p-8 text-center bg-red-100 border border-red-400 text-red-700 min-h-screen">
          <h1 className="text-2xl font-bold mb-4">Error de Conexión</h1>
          <p>La base de datos no está disponible. No se puede completar el registro.</p>
          <p className="mt-4 text-sm">Modo de Operación: **Sin persistencia/Registro inactivo**.</p>
        </div>
      );
    }
    // If a user ID is set but profile data is missing, show registration
    return <RegisterView db={db} auth={auth} />;
  }
  
  // Main application view
  let Content;
  switch (page) {
    case 'home':
      Content = <HomeView userProfile={userProfile} />;
      break;
    case 'mail':
      Content = <MailView db={db} userId={userId} userProfile={userProfile} />;
      break;
    case 'world':
      Content = <WorldView />;
      break;
    case 'profile':
      Content = <ProfileView userProfile={userProfile} userId={userId} onLogout={handleLogout} />;
      break;
    case 'register':
      // Prevent register view if profile is already loaded (fallback for nav logic)
      Content = <HomeView userProfile={userProfile} />;
      break;
    default:
      Content = <HomeView userProfile={userProfile} />;
  }

  return (
    <div className={`relative min-h-screen pb-20`} style={{ backgroundColor: colors.background }}>
      <header className="fixed top-0 left-0 right-0 shadow-xl p-4 z-40" style={{ backgroundColor: colors.primary }}>
        <div className="flex justify-between items-center max-w-xl mx-auto">
          <div className="flex items-center">
            <LoopLogo className="w-8 h-8 mr-2" />
            <span className="text-2xl font-black text-white">LOOP</span>
          </div>
          <Search className="w-6 h-6 text-white cursor-pointer hover:text-orange transition" style={{ color: colors.turquesa }} />
        </div>
      </header>

      <main className="pt-16 max-w-xl mx-auto">
        {Content}
      </main>

      <BottomNav activePage={page} onNavigate={setPage} />
    </div>
  );
};

export default App;

// Helper style for slow spin animation
const style = document.createElement('style');
style.textContent = `
  @keyframes spin-slow {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .animate-spin-slow {
    animation: spin-slow 5s linear infinite;
  }
`;
document.head.appendChild(style);