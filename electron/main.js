import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer'; 

// SILENCIAR ADVERTENCIAS DE SEGURIDAD EN CONSOLA
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false, // Necesario para require('electron') en el front
      webSecurity: false,      // IMPORTANTE: Permite cargar recursos locales y evita errores CORS
      allowRunningInsecureContent: true 
    },
  });

  // === CORRECCIÓN DE PANTALLA BLANCA ===
  // Detectamos si estamos en desarrollo comprobando la variable de entorno NODE_ENV
  // o si existe VITE_DEV_SERVER_URL.
  const isDev = process.env.NODE_ENV === 'development' || process.env.VITE_DEV_SERVER_URL;

  if (isDev) {
    // En desarrollo, cargamos la URL de Vite (normalmente puerto 5173)
    console.log("Modo Desarrollo detectado: Cargando http://localhost:5173");
    win.loadURL('http://localhost:5173');
    // Opcional: Abrir las herramientas de desarrollo automáticamente
    // win.webContents.openDevTools();
  } else {
    // En producción, cargamos el archivo compilado
    console.log("Modo Producción: Cargando archivo local");
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// === LÓGICA DE ENVÍO DE CORREO (Backend Electron) ===
ipcMain.handle('send-email', async (event, { to, subject, text }) => {
  console.log("Procesando envío de correo a:", to);

  // Configuración del transporte Gmail
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'informatica@munisanpedro.cl',
      pass: 'yywg jhdy pkvp ytus' 
    }
  });

  const mailOptions = {
    from: '"Soporte DIDECO" <informatica@munisanpedro.cl>',
    to: to,
    subject: subject,
    text: text,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #333; border: 1px solid #ddd; border-radius: 5px;">
        <h2 style="color: #2563EB; margin-top: 0;">Sistema DIDECO</h2>
        <p style="white-space: pre-line; font-size: 14px;">${text}</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 11px; color: #888;">Este es un mensaje automático, por favor no responder.</p>
      </div>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Correo enviado exitosamente:', info.response);
    return { success: true };
  } catch (error) {
    console.error('Error enviando correo:', error);
    return { success: false, error: error.message };
  }
});