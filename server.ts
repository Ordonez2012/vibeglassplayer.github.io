import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Helper to parse cookies manually without installing extra dependencies
const parseCookies = (cookieHeader: string | undefined): Record<string, string> => {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce((acc, cookie) => {
    const [key, value] = cookie.trim().split('=');
    if (key && value) {
      acc[key] = decodeURIComponent(value);
    }
    return acc;
  }, {} as Record<string, string>);
};

// Helper to add cookie for iframe-safe (SameSite=None, Secure) session management
const addCookie = (res: express.Response, name: string, value: string, maxAge: number) => {
  const cookieStr = `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
  const existingHeaders = res.getHeader('Set-Cookie');
  if (!existingHeaders) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existingHeaders)) {
    res.setHeader('Set-Cookie', [...existingHeaders, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [existingHeaders as string, cookieStr]);
  }
};

// Calculate Spotify Redirect URI dynamically
const getRedirectUri = (req: express.Request) => {
  let origin = process.env.APP_URL;
  // If APP_URL is empty, is a placeholder, or is not an absolute HTTP/HTTPS URL, compute it dynamically from request headers
  if (!origin || origin === "MY_APP_URL" || origin === "YOUR_APP_URL" || !origin.startsWith("http")) {
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
    origin = `${proto}://${host}`;
  }
  const baseUrl = origin.endsWith('/') ? origin.slice(0, -1) : origin;
  return `${baseUrl}/auth/callback`;
};

// Spotify Auth Status
app.get("/api/spotify/status", (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const authenticated = !!cookies.spotify_access_token || !!cookies.spotify_refresh_token;
  const clientSecretConfigured = !!(process.env.SPOTIFY_CLIENT_SECRET || process.env.SPOTIFY_CLIENT_SEC);
  res.json({ authenticated, clientSecretConfigured, clientId: process.env.SPOTIFY_CLIENT_ID || "a8ed6e87cf5a47ceaa5855cef1830c3e" });
});

// Spotify Login Auth URL Generator
app.get("/api/spotify/auth-url", (req, res) => {
  const clientId = process.env.SPOTIFY_CLIENT_ID || "a8ed6e87cf5a47ceaa5855cef1830c3e";
  const redirectUri = getRedirectUri(req);
  
  // Scopes required for features: read top, saved tracks, read & create playlists
  const scopes = [
    "user-read-private",
    "user-read-email",
    "user-top-read",
    "playlist-read-private",
    "playlist-read-collaborative",
    "playlist-modify-public",
    "playlist-modify-private",
    "user-library-read",
    "user-library-modify"
  ].join(" ");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes,
    show_dialog: "true" // Force dialog so user can switch accounts easily
  });

  res.json({ url: `https://accounts.spotify.com/authorize?${params.toString()}` });
});

// Spotify Logout
app.post("/api/spotify/logout", (req, res) => {
  res.setHeader('Set-Cookie', [
    'spotify_access_token=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
    'spotify_refresh_token=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0'
  ]);
  res.json({ success: true });
});

// Spotify Code callback exchange
app.get(["/auth/callback", "/auth/callback/"], async (req, res) => {
  const code = req.query.code as string;
  const error = req.query.error as string;

  if (error) {
    return res.send(`
      <html>
        <body style="background: #060b14; color: #f3f4f6; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh;">
          <h2 style="color: #ef4444;">Error de Autenticación</h2>
          <p>${error}</p>
          <button onclick="window.close()" style="background: #ef4444; color: white; border: none; padding: 10px 20px; border-radius: 8px; cursor: pointer;">Cerrar Ventana</button>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(error)} }, '*');
              window.close();
            }
          </script>
        </body>
      </html>
    `);
  }

  if (!code) {
    return res.status(400).send("Falta el código de autorización.");
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID || "a8ed6e87cf5a47ceaa5855cef1830c3e";
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET || process.env.SPOTIFY_CLIENT_SEC;

  if (!clientSecret) {
    return res.send(`
      <html>
        <body style="background: #060b14; color: #f3f4f6; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px; text-align: center;">
          <h2 style="color: #f59e0b;">Falta configurar la clave secreta</h2>
          <p style="max-width: 500px; line-height: 1.6; color: rgba(255,255,255,0.7); font-size: 14px;">Para poder conectar con Spotify, debes añadir tu <strong>SPOTIFY_CLIENT_SECRET</strong> en los Secretos de la aplicación en AI Studio (Icono de engranaje en la esquina superior derecha > Secrets).</p>
          <div style="background: rgba(255,255,255,0.03); padding: 15px; border-radius: 12px; font-family: monospace; text-align: left; margin: 20px auto; max-width: 550px; font-size: 11px; border: 1px solid rgba(255,255,255,0.08); color: rgba(255,255,255,0.6);">
            <strong>Callback URLs que debes registrar en tu Spotify App (Developer Dashboard):</strong><br/>
            - http://localhost:3000/auth/callback<br/>
            - ${getRedirectUri(req)}
          </div>
          <button onclick="window.close()" style="background: #7c3aed; color: white; border: none; padding: 10px 24px; border-radius: 8px; cursor: pointer; font-weight: bold;">Cerrar Ventana</button>
        </body>
      </html>
    `);
  }

  try {
    const redirectUri = getRedirectUri(req);
    const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64")
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri
      }).toString()
    });

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      throw new Error(`Error de Spotify: ${errText}`);
    }

    const tokens = await tokenResponse.json();

    // Set secure cookies for iframe compatibility
    addCookie(res, "spotify_access_token", tokens.access_token, tokens.expires_in);
    if (tokens.refresh_token) {
      addCookie(res, "spotify_refresh_token", tokens.refresh_token, 31536000);
    }

    res.send(`
      <html>
        <body style="background: #060b14; color: #f3f4f6; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh;">
          <h2 style="color: #10b981;">¡Conectado con Spotify con éxito!</h2>
          <p>Esta ventana se cerrará automáticamente.</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
  } catch (err: any) {
    console.error("Error exchanging Spotify code:", err);
    
    const isInvalidClient = err.message && (err.message.includes("invalid_client") || err.message.includes("client secret") || err.message.includes("Invalid client secret"));
    
    res.status(500).send(`
      <html>
        <body style="background: #060b14; color: #f3f4f6; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 30px; text-align: center; box-sizing: border-box;">
          <div style="background: rgba(239, 68, 68, 0.05); border: 1px solid rgba(239, 68, 68, 0.2); border-radius: 20px; padding: 30px; max-width: 500px; width: 100%;">
            <div style="width: 50px; height: 50px; border-radius: 50%; background: rgba(239, 68, 68, 0.1); display: flex; align-items: center; justify-content: center; margin: 0 auto 20px;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            
            <h2 style="color: #ef4444; margin-top: 0; font-size: 20px; font-weight: bold;">Error de Autenticación</h2>
            
            <p style="font-size: 14px; color: rgba(255, 255, 255, 0.7); line-height: 1.6; margin: 15px 0 25px;">
              ${isInvalidClient 
                ? '<strong>¡Mala combinación de credenciales!</strong> Has configurado tu propia clave secreta (Secret) en AI Studio, pero estás usando el Client ID por defecto o viceversa. Para que funcione, debes configurar <strong>ambas</strong> variables con tu propia aplicación de Spotify.'
                : `No se pudo completar el intercambio de tokens con Spotify: <br/><span style="font-family: monospace; color: #f87171; background: rgba(0,0,0,0.3); padding: 4px 8px; border-radius: 6px; display: inline-block; margin-top: 8px;">${err.message}</span>`}
            </p>

            ${isInvalidClient ? `
              <div style="text-align: left; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; padding: 15px; margin-bottom: 25px; font-size: 12px; color: rgba(255,255,255,0.6); line-height: 1.5;">
                <h4 style="margin: 0 0 8px; color: #a78bfa; font-size: 13px;">Cómo solucionarlo:</h4>
                <ol style="margin: 0; padding-left: 20px;">
                  <li style="margin-bottom: 6px;">Abre el panel derecho en <strong>AI Studio</strong>.</li>
                  <li style="margin-bottom: 6px;">Ve al menú de <strong>Settings (Icono de engranaje)</strong> y haz clic en <strong>Secrets</strong>.</li>
                  <li style="margin-bottom: 6px;">Asegúrate de tener creados <strong>ambos</strong> secretos con tus claves del Spotify Developer Dashboard:
                    <ul style="margin: 4px 0 0; padding-left: 15px; font-family: monospace; color: #e2e8f0;">
                      <li><strong>SPOTIFY_CLIENT_ID</strong></li>
                      <li><strong>SPOTIFY_CLIENT_SECRET</strong></li>
                    </ul>
                  </li>
                </ol>
              </div>
            ` : ''}

            <button onclick="window.close()" style="background: #1db954; color: black; border: none; padding: 12px 24px; border-radius: 12px; cursor: pointer; font-weight: bold; font-size: 13px; transition: all 0.2s;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
              Cerrar Ventana e Intentar de Nuevo
            </button>
          </div>
          
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
            }
          </script>
        </body>
      </html>
    `);
  }
});

// Helper for proxying requests to Spotify Web API with auto-refresh and rate limits (HTTP 429)
async function spotifyFetch(url: string, req: express.Request, res: express.Response, options: RequestInit = {}): Promise<Response | null> {
  const cookies = parseCookies(req.headers.cookie);
  let accessToken = cookies.spotify_access_token;
  const refreshToken = cookies.spotify_refresh_token;

  const clientId = process.env.SPOTIFY_CLIENT_ID || "a8ed6e87cf5a47ceaa5855cef1830c3e";
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET || process.env.SPOTIFY_CLIENT_SEC;

  if (!accessToken && refreshToken && clientSecret) {
    try {
      const refreshResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64")
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: refreshToken
        }).toString()
      });

      if (refreshResponse.ok) {
        const refreshData = await refreshResponse.json();
        accessToken = refreshData.access_token;
        addCookie(res, "spotify_access_token", accessToken, refreshData.expires_in);
        if (refreshData.refresh_token) {
          addCookie(res, "spotify_refresh_token", refreshData.refresh_token, 31536000);
        }
      }
    } catch (refreshErr) {
      console.error("Failed to automatically refresh Spotify token:", refreshErr);
    }
  }

  if (!accessToken) {
    res.status(401).json({ error: "No estás autenticado con Spotify. Por favor inicia sesión." });
    return null;
  }

  const fetchWithRetry = async (targetUrl: string, reqOptions: RequestInit, attempts = 0): Promise<Response> => {
    const finalHeaders: Record<string, string> = {
      ...(reqOptions.headers as Record<string, string>),
      "Authorization": `Bearer ${accessToken}`
    };

    const response = await fetch(targetUrl, {
      ...reqOptions,
      headers: finalHeaders
    });

    if (response.status === 429) {
      const retryAfterStr = response.headers.get("Retry-After");
      const retryAfterSec = retryAfterStr ? parseInt(retryAfterStr, 10) : Math.pow(2, attempts);
      console.warn(`Spotify 429 Rate Limit. Reintentando en ${retryAfterSec} segundos...`);
      if (attempts < 3) {
        await new Promise((resolve) => setTimeout(resolve, retryAfterSec * 1000));
        return fetchWithRetry(targetUrl, reqOptions, attempts + 1);
      }
    }

    return response;
  };

  let response = await fetchWithRetry(url, options);

  // If we got a 401, maybe the token expired exactly at that moment. Try refreshing once more.
  if (response.status === 401 && refreshToken && clientSecret) {
    try {
      const refreshResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64")
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: refreshToken
        }).toString()
      });

      if (refreshResponse.ok) {
        const refreshData = await refreshResponse.json();
        accessToken = refreshData.access_token;
        addCookie(res, "spotify_access_token", accessToken, refreshData.expires_in);
        
        response = await fetchWithRetry(url, options);
      }
    } catch (refreshErr) {
      console.error("Second token refresh attempt failed:", refreshErr);
    }
  }

  return response;
}

// Proxy: Get current user profile
app.get("/api/spotify/me", async (req, res) => {
  const response = await spotifyFetch("https://api.spotify.com/v1/me", req, res);
  if (!response) return;
  
  if (!response.ok) {
    const errText = await response.text();
    return res.status(response.status).send(errText);
  }
  const data = await response.json();
  res.json(data);
});

// Proxy: Get top tracks
app.get("/api/spotify/top-tracks", async (req, res) => {
  const response = await spotifyFetch("https://api.spotify.com/v1/me/top/tracks?limit=30", req, res);
  if (!response) return;
  
  if (!response.ok) {
    const errText = await response.text();
    return res.status(response.status).send(errText);
  }
  const data = await response.json();
  res.json(data);
});

// Proxy: Get user's playlists
app.get("/api/spotify/playlists", async (req, res) => {
  const response = await spotifyFetch("https://api.spotify.com/v1/me/playlists?limit=40", req, res);
  if (!response) return;
  
  if (!response.ok) {
    const errText = await response.text();
    return res.status(response.status).send(errText);
  }
  const data = await response.json();
  res.json(data);
});

// Proxy: Get tracks of a specific playlist
app.get("/api/spotify/playlists/:id/tracks", async (req, res) => {
  const response = await spotifyFetch(`https://api.spotify.com/v1/playlists/${req.params.id}/tracks?limit=50`, req, res);
  if (!response) return;
  
  if (!response.ok) {
    const errText = await response.text();
    return res.status(response.status).send(errText);
  }
  const data = await response.json();
  res.json(data);
});

// Proxy: Search Spotify tracks
app.get("/api/spotify/search", async (req, res) => {
  const query = req.query.q as string;
  if (!query) {
    return res.status(400).json({ error: "Falta el término de búsqueda." });
  }
  const response = await spotifyFetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=20`, req, res);
  if (!response) return;
  
  if (!response.ok) {
    const errText = await response.text();
    return res.status(response.status).send(errText);
  }
  const data = await response.json();
  res.json(data);
});

// Proxy: Export current tracks / recommendations into a brand new Spotify Playlist
app.post("/api/spotify/playlist/create", async (req, res) => {
  try {
    const { name, description, trackUris } = req.body;
    if (!name || !Array.isArray(trackUris) || trackUris.length === 0) {
      return res.status(400).json({ error: "Se requiere un nombre de playlist y una lista de URIs de canciones." });
    }

    // 1. Get User ID
    const meResponse = await spotifyFetch("https://api.spotify.com/v1/me", req, res);
    if (!meResponse) return;
    if (!meResponse.ok) {
      const errText = await meResponse.text();
      return res.status(meResponse.status).send(errText);
    }
    const me = await meResponse.json();
    const userId = me.id;

    // 2. Create the Playlist
    const createResponse = await spotifyFetch(`https://api.spotify.com/v1/users/${userId}/playlists`, req, res, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description: description || "Creada con VibeGlass DJ IA",
        public: false
      })
    });
    if (!createResponse) return;
    if (!createResponse.ok) {
      const errText = await createResponse.text();
      return res.status(createResponse.status).send(createResponse.status);
    }
    const playlist = await createResponse.json();
    const playlistId = playlist.id;

    // 3. Add tracks in batches of max 100 as per Spotify spec limits
    const addResponse = await spotifyFetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, req, res, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uris: trackUris.slice(0, 100)
      })
    });
    if (!addResponse) return;
    if (!addResponse.ok) {
      const errText = await addResponse.text();
      return res.status(addResponse.status).send(addResponse.status);
    }

    res.json({ success: true, playlistId, externalUrl: playlist.external_urls?.spotify });
  } catch (err: any) {
    console.error("Failed to create Spotify playlist:", err);
    res.status(500).json({ error: err.message || "No se pudo exportar la playlist." });
  }
});

// Initialize Gemini client with proper user-agent as per SDK guidelines
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API endpoint for Smart Recommendations
app.post("/api/recommendations", async (req, res) => {
  try {
    const { tracks, currentTrack, moodPrompt } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "Falta la clave API de Gemini. Por favor configure GEMINI_API_KEY en los secretos." 
      });
    }

    // Prepare a descriptive text list of user's tracks for Gemini
    const trackListString = Array.isArray(tracks) && tracks.length > 0
      ? tracks.map((t: any, index: number) => `[${index}] "${t.title}" por "${t.artist}" (${t.duration || 180}s)`).join("\n")
      : "Ninguna canción cargada (vacío)";

    const currentTrackString = currentTrack 
      ? `Canción actualmente sonando: "${currentTrack.title}" por "${currentTrack.artist}"`
      : "Ninguna canción sonando actualmente.";

    const userMoodPrompt = moodPrompt 
      ? `Indicación de ambiente/mood preferido del usuario: "${moodPrompt}"`
      : "No hay una indicación de ambiente específica; genera en base al vibe de la lista.";

    const prompt = `
Actúas como un curador musical experto e inteligencia artificial melómana.
Analiza la siguiente lista de reproducción cargada por el usuario (archivos locales) y la canción actual.
Genera un análisis de vibras y recomienda canciones externas comerciales que combinen excelentemente.
También genera una secuencia de reproducción inteligente de sus canciones actuales para una transición perfecta (Smart Sequence).

DATOS DE LA PLAYLIST:
${trackListString}

ESTADO ACTUAL:
${currentTrackString}

REQUERIMIENTO DE AMBIENTE:
${userMoodPrompt}

Por favor responde estrictamente en formato JSON de acuerdo al esquema indicado.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Eres un DJ virtual sofisticado con excelente gusto en todos los géneros, desde indie pop, lofi, rock clásico, electrónica hasta jazz.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            playlistVibe: { 
              type: Type.STRING, 
              description: "Un breve análisis poético y con onda (en español) del ambiente o vibra que tiene la lista de reproducción actual." 
            },
            smartSequence: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
              description: "Los índices numéricos de las canciones provistas reordenados de forma inteligente para que el flujo y transición de tempo o ambiente sea el ideal."
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Título de la canción recomendada" },
                  artist: { type: Type.STRING, description: "Nombre del artista" },
                  genre: { type: Type.STRING, description: "Género musical" },
                  reason: { type: Type.STRING, description: "Explicación breve de por qué esta canción combina maravillosamente con el mood actual" },
                  vibe: { type: Type.STRING, description: "Un tag corto del mood de la canción (ej. Enérgico, Nocturno, Melancólico)" }
                },
                required: ["title", "artist", "reason", "vibe"]
              },
              description: "Una lista de exactamente 4 o 5 recomendaciones de canciones del mundo real que expandirían genial esta playlist."
            }
          },
          required: ["playlistVibe", "recommendations"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("No se obtuvo texto de respuesta de Gemini.");
    }

    const data = JSON.parse(resultText);
    res.json(data);
  } catch (error: any) {
    console.error("Error in /api/recommendations:", error);
    res.status(500).json({ error: error?.message || "Ocurrió un error al generar recomendaciones." });
  }
});

// Serve static build files in production, use Vite middleware in development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
