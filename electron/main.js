import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import sql from 'mssql';
import cors from 'cors';
import nodemailer from 'nodemailer';
import crypto from 'crypto';

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

const expressApp = express();
expressApp.use(cors());

const dbConfig = {
    user: 'dideco',
    password: 'App_Dideco_25',
    server: '192.168.2.12',
    database: 'Adquisiciones',
    options: { encrypt: false, trustServerCertificate: true }
};

expressApp.get('/api/sincronizar', async (req, res) => {
    let pool;
    try {
        console.log("--> Conectando a SQL...");
        pool = await sql.connect(dbConfig);
        const request = pool.request();

        req.on('close', () => {
            console.log("Cancelado.");
            request.cancel();
        });

        const { year, oc } = req.query;
        console.log(`--> Filtros: Año=[${year}], OC=[${oc}]`);

        // 1. REGLA OBLIGATORIA: Solo Departamentos 4 y 24
        let whereConditions = ["DS.[Codigo_Departamento] IN (4, 24)"];

        // 2. Filtro Año
        if (year && year !== 'all') {
            const yearNum = parseInt(year);
            if (!isNaN(yearNum)) {
                whereConditions.push(`DS.[Ano_Proceso] = ${yearNum}`);
            }
        } 
        
        // 3. Filtro Orden de Compra (ARREGLADO)
        if (oc && oc.trim() !== '') {
            const cleanOC = oc.replace(/['";]/g, ''); 
            // Busca en la tabla principal O en la tabla secundaria
            whereConditions.push(`(DS.[Numero_Orden_Compra] LIKE '%${cleanOC}%' OR OCS.[Numero_Orden_Compra_Chile_Compras] LIKE '%${cleanOC}%')`);
        }

        const whereClause = "WHERE " + whereConditions.join(" AND ");
        
        // CORRECCIÓN: INNER JOIN para traer solo los 283 registros válidos/cruzados
        const query = `
            SELECT
                DS.[Codigo_Producto], DS.[Ano_Proceso], DS.[Obs_Linea],
                DS.[Codigo_Direccion], DS.[Codigo_Departamento], DS.[Codigo_Seccion],
                DS.[Precio_Compra], DS.[Numero_Orden_Compra], DS.[Cantidad],
                OCS.[Numero_Orden_Compra_Chile_Compras], OCS.[Fecha_Subida]
            FROM [Adquisiciones].[dbo].[Detalle_Salida] AS DS
            INNER JOIN [Adquisiciones].[dbo].[Ordenes_Compras_Subidas_Spoke] AS OCS
                ON DS.[Numero_Orden_Compra] = OCS.[Numero_Orden_Compra]
            ${whereClause}
        `;

        const result = await request.query(query);
        
        const items = result.recordset.map(row => ({
            id: crypto.randomUUID(),
            code: String(row.Codigo_Producto || ''),
            name: row.Obs_Linea || 'Sin Descripción',
            category: String(row.Codigo_Departamento),
            quantity: parseInt(row.Cantidad || 0),
            price: parseInt(row.Precio_Compra || 0),
            criticalStock: 5,
            description: `OC: ${row.Numero_Orden_Compra}`,
            purchaseDate: row.Fecha_Subida
        }));

        console.log(`--> Enviando ${items.length} registros.`);
        res.json({ success: true, data: items });

    } catch (err) {
        if (err.code === 'ECANCEL') {
            console.log("Consulta cancelada.");
        } else {
            console.error("Error SQL:", err);
            if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
        }
    } finally {
        if (pool) pool.close();
    }
});

const SERVER_PORT = 3001;
expressApp.listen(SERVER_PORT, () => console.log(`API SQL lista en puerto ${SERVER_PORT}`));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 800,
    webPreferences: {
      nodeIntegration: true, contextIsolation: false, webSecurity: false, allowRunningInsecureContent: true 
    },
  });
  const isDev = process.env.NODE_ENV === 'development' || process.env.VITE_DEV_SERVER_URL;
  if (isDev) mainWindow.loadURL('http://localhost:5173');
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('send-email', async (event, { to, subject, text }) => {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: 'informatica@munisanpedro.cl', pass: 'yywg jhdy pkvp ytus' }
  });
  try {
    await transporter.sendMail({ from: 'DIDECO <informatica@munisanpedro.cl>', to, subject, text });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});