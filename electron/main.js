import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import sql from 'mssql';
import cors from 'cors';
import nodemailer from 'nodemailer';

// Silenciar advertencias de seguridad en la consola
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

// ---------------------------------------------------------
// 1. CONFIGURACIÓN DEL SERVIDOR SQL (API Local)
// ---------------------------------------------------------
const expressApp = express();
expressApp.use(cors());

// Credenciales SQL Server
const dbConfig = {
    user: 'dideco',
    password: 'App_Dideco_25',
    server: '192.168.2.12',
    database: 'Adquisiciones',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

expressApp.get('/api/sincronizar', async (req, res) => {
    let pool;
    try {
        console.log("Iniciando conexión a SQL Server...");
        pool = await sql.connect(dbConfig);
        
        const request = pool.request();

        // Detectar si el usuario canceló la petición (Botón Detener)
        req.on('close', () => {
            console.log("Conexión interrumpida por el cliente. Cancelando consulta SQL...");
            request.cancel();
        });

        // --- LÓGICA DE FILTRO POR INPUT MANUAL ---
        const deptInput = req.query.dept; // Recibe lo que escribiste en el Input
        console.log(`Solicitud recibida. Filtro Input: "${deptInput}"`);

        let whereClause = "";

        // Si el usuario escribió algo y es un número válido
        if (deptInput && deptInput.trim() !== '') {
             const deptNum = parseInt(deptInput);
             if (!isNaN(deptNum)) {
                 // Filtro exacto por el número escrito
                 whereClause = `WHERE DS.[Codigo_Departamento] = ${deptNum}`;
             } else {
                 // Si escribió texto que no es número, por seguridad usamos el default
                 whereClause = "WHERE DS.[Codigo_Departamento] IN (4, 24)";
             }
        } else {
             // Si el input está vacío, usamos la regla por defecto (4 y 24)
             whereClause = "WHERE DS.[Codigo_Departamento] IN (4, 24)";
        }

        const query = `
            SELECT
                DS.[Codigo_Producto],
                DS.[Ano_Proceso],
                DS.[Obs_Linea],
                DS.[Codigo_Direccion],
                DS.[Codigo_Departamento],
                DS.[Codigo_Seccion],
                DS.[Precio_Compra],
                DS.[Numero_Orden_Compra],
                DS.[Cantidad],
                OCS.[Numero_Orden_Compra_Chile_Compras],
                OCS.[Fecha_Subida]
            FROM [Adquisiciones].[dbo].[Detalle_Salida] AS DS
            INNER JOIN [Adquisiciones].[dbo].[Ordenes_Compras_Subidas_Spoke] AS OCS
                ON DS.[Numero_Orden_Compra] = OCS.[Numero_Orden_Compra]
            ${whereClause}
        `;

        const result = await request.query(query);
        
        // Mapeo de datos para el Frontend
        const items = result.recordset.map(row => ({
            id: String(row.Codigo_Producto || Math.random()),
            name: row.Obs_Linea || 'Sin Descripción',
            
            // Enviamos SOLO EL NÚMERO (Raw Data)
            // Esto es crucial para que el filtro exacto funcione en el frontend
            category: row.Codigo_Departamento, 
            
            quantity: parseInt(row.Cantidad || 0),
            price: parseInt(row.Precio_Compra || 0),
            criticalStock: 5,
            description: `OC: ${row.Numero_Orden_Compra}`,
            purchaseDate: row.Fecha_Subida
        }));

        console.log(`Enviando ${items.length} registros (Filtro aplicado: ${deptInput || 'Default'}).`);
        res.json({ success: true, data: items });

    } catch (err) {
        if (err.code === 'ECANCEL') {
            console.log("Consulta SQL cancelada por el usuario.");
        } else {
            console.error("Error SQL:", err);
            if (!res.headersSent) {
                res.status(500).json({ success: false, error: err.message });
            }
        }
    } finally {
        if (pool) pool.close();
    }
});

const SERVER_PORT = 3001;
expressApp.listen(SERVER_PORT, () => {
    console.log(`Servidor SQL interno listo en puerto ${SERVER_PORT}`);
});

// ---------------------------------------------------------
// 2. CONFIGURACIÓN DE LA VENTANA (Electron)
// ---------------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Sistema DIDECO",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
      allowRunningInsecureContent: true 
    },
  });

  const isDev = process.env.NODE_ENV === 'development' || process.env.VITE_DEV_SERVER_URL;

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// === LOGICA DE ENVIO DE CORREO ===
ipcMain.handle('send-email', async (event, { to, subject, text }) => {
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
    text: text
  };

  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});