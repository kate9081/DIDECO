import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import sql from 'mssql';
import cors from 'cors';

// ---------------------------------------------------------
// 1. CONFIGURACIÓN DEL SERVIDOR SQL (El Puente)
// ---------------------------------------------------------
const expressApp = express();
expressApp.use(cors());

// Tus credenciales de SQL Server
const dbConfig = {
    user: 'dideco',
    password: 'App_Dideco_25',
    server: '192.168.2.12',
    database: 'Adquisiciones',
    options: {
        encrypt: false, // Importante para redes locales
        trustServerCertificate: true
    }
};

// Esta es la ruta que tu botón de React llamará
expressApp.get('/api/sincronizar', async (req, res) => {
    try {
        console.log("Iniciando conexión a SQL Server...");
        let pool = await sql.connect(dbConfig);
        
        // Tu consulta SQL original (copiada de tu Python)
        const query = `
            SELECT
                DS.[Codigo_Producto], DS.[Ano_Proceso], DS.[Obs_Linea],
                DS.[Codigo_Direccion], DS.[Codigo_Departamento], DS.[Codigo_Seccion],
                DS.[Precio_Compra], DS.[Numero_Orden_Compra], DS.[Cantidad],
                OCS.[Numero_Orden_Compra_Chile_Compras], OCS.[Fecha_Subida]
            FROM [Adquisiciones].[dbo].[Detalle_Salida] AS DS
            INNER JOIN [Adquisiciones].[dbo].[Ordenes_Compras_Subidas_Spoke] AS OCS 
                ON DS.[Numero_Orden_Compra] = OCS.[Numero_Orden_Compra];
        `;

        const result = await pool.request().query(query);
        
        // Convertimos los datos al formato que usa tu App
        const items = result.recordset.map(row => ({
            id: String(row.Codigo_Producto || Math.random()),
            name: row.Obs_Linea || 'Sin Descripción',
            category: `Depto: ${row.Codigo_Departamento}`,
            quantity: parseInt(row.Cantidad || 0),
            price: parseInt(row.Precio_Compra || 0),
            criticalStock: 5,
            description: `OC: ${row.Numero_Orden_Compra} / ChileCompra: ${row.Numero_Orden_Compra_Chile_Compras}`,
            purchaseDate: row.Fecha_Subida
        }));

        console.log(`Encontrados ${items.length} registros.`);
        res.json({ success: true, data: items });
        pool.close();

    } catch (err) {
        console.error("Error SQL:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Iniciamos este servidor interno en el puerto 3001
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
    },
  });

  // En desarrollo carga la URL de Vite, en producción carga el archivo construido
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});