# 📊 Retell AI Dashboard - Lending Tower

Dashboard personalizado para visualizar métricas de llamadas de Retell AI integrado con n8n.

## 🚀 Características

- ✅ Visualización en tiempo real de métricas de llamadas
- ✅ Sistema de caché inteligente (5 minutos)
- ✅ Integración con n8n webhook
- ✅ Gráficos interactivos (Chart.js)
- ✅ Responsive design
- ✅ Auto-refresh automático
- ✅ Listo para Railway deployment

## 📋 Prerequisitos

1. **n8n workflow** configurado con:
   - Webhook trigger (GET)
   - HTTP Request a Retell API
   - Procesamiento de datos

2. **Cuenta de Railway** (o cualquier hosting Node.js)

## 🛠️ Instalación Local

1. Clona el repositorio:
```bash
git clone <tu-repo>
cd retell-dashboard
```

2. Instala dependencias:
```bash
npm install
```

3. Configura variables de entorno:
```bash
cp .env.example .env
```

Edita `.env` y agrega tu URL de n8n:
```
N8N_WEBHOOK_URL=https://tu-n8n.app.n8n.cloud/webhook/dashboard-calls
```

4. Inicia el servidor:
```bash
npm start
```

5. Abre en tu navegador:
```
http://localhost:3000
```

## 🚂 Deploy en Railway

### Opción 1: Desde GitHub (Recomendado)

1. Sube el código a GitHub:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <tu-repo-url>
git push -u origin main
```

2. En Railway:
   - Crea nuevo proyecto
   - Selecciona "Deploy from GitHub repo"
   - Conecta tu repositorio
   - Railway detectará automáticamente el proyecto Node.js

3. Configura variables de entorno en Railway:
   - Ve a Variables
   - Agrega: `N8N_WEBHOOK_URL=tu-webhook-url`

4. Railway desplegará automáticamente
   - Obtendrás una URL pública: `https://tu-app.railway.app`

### Opción 2: Railway CLI

```bash
# Instala Railway CLI
npm i -g @railway/cli

# Login
railway login

# Inicia proyecto
railway init

# Deploy
railway up
```

## 🔧 Configuración n8n

Tu workflow de n8n debe retornar JSON con esta estructura:

```json
{
  "total_calls": 150,
  "today": 25,
  "avg_duration": 180,
  "success_rate": 0.85,
  "by_tier": {
    "Tier 1": 50,
    "Tier 2": 60,
    "Tier 3": 40
  },
  "trend_labels": ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
  "trend_data": [12, 19, 15, 25, 22, 18, 20]
}
```

### Ejemplo de Code Node en n8n:

```javascript
const calls = $input.all();

// Procesar llamadas de Retell
const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

const metrics = {
  total_calls: calls.length,
  today: calls.filter(c => new Date(c.json.start_timestamp) >= today).length,
  avg_duration: calls.reduce((acc, c) => acc + (c.json.call_analysis?.call_duration || 0), 0) / calls.length,
  success_rate: calls.filter(c => c.json.call_analysis?.call_successful).length / calls.length,
  by_tier: {}
};

// Agrupar por tier (ajusta según tus custom fields)
calls.forEach(call => {
  const tier = call.json.metadata?.tier || 'Sin tier';
  metrics.by_tier[tier] = (metrics.by_tier[tier] || 0) + 1;
});

// Tendencia últimos 7 días (ejemplo simple)
const last7Days = [];
const trendData = [];
for (let i = 6; i >= 0; i--) {
  const date = new Date(now);
  date.setDate(date.getDate() - i);
  const dayName = date.toLocaleDateString('es-ES', { weekday: 'short' });
  last7Days.push(dayName);
  
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  
  const count = calls.filter(c => {
    const callDate = new Date(c.json.start_timestamp);
    return callDate >= dayStart && callDate < dayEnd;
  }).length;
  
  trendData.push(count);
}

metrics.trend_labels = last7Days;
metrics.trend_data = trendData;

return [{ json: metrics }];
```

## 📊 Embedear en GHL

Una vez desplegado en Railway:

1. Copia tu URL de Railway: `https://tu-app.railway.app`

2. En GHL Dashboard:
   - Agrega widget de "Embed/IFrame"
   - Pega la URL
   - Ajusta tamaño (recomendado: altura mínima 800px)

## 🔄 API Endpoints

- `GET /` - Dashboard principal
- `GET /api/metrics` - Obtener métricas (usa caché)
- `POST /api/refresh` - Forzar actualización de datos
- `GET /health` - Health check

## ⚙️ Configuración Avanzada

### Ajustar duración del caché

En `server.js`, línea 13:
```javascript
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos
```

Cambia a 10 minutos:
```javascript
const CACHE_DURATION = 10 * 60 * 1000;
```

### Personalizar colores

En `public/index.html`, busca la sección de estilos y modifica:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

## 🐛 Troubleshooting

### Error: "Failed to fetch metrics"
- Verifica que tu URL de n8n sea correcta
- Verifica que el webhook de n8n esté activo
- Revisa los logs en Railway

### Dashboard no carga
- Verifica que Railway esté corriendo
- Revisa las variables de entorno en Railway
- Comprueba los logs: `railway logs`

### n8n timeout
- Aumenta el timeout en `server.js`:
```javascript
timeout: 60000 // 60 segundos
```

## 📝 Notas

- El caché evita hacer llamadas excesivas a Retell API
- Auto-refresh cada 5 minutos
- Botón manual de refresh disponible
- Los datos se procesan en n8n para mejor performance

## 🤝 Soporte

Para issues o mejoras, abre un issue en el repositorio.

---

Hecho con ❤️ para Lending Tower
