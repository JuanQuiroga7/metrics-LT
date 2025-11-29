const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Environment variables
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_TABLE = process.env.SUPABASE_TABLE || 'retell_calls';

// Inicializar cliente de Supabase
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ ERROR: SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY no están configuradas en el archivo .env');
} else {
  console.log('✅ Supabase configurado:', SUPABASE_URL.substring(0, 30) + '...');
  console.log('🔑 Using service_role key (bypasses RLS)');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Cache para evitar llamar a n8n en cada request
let cachedData = null;
let lastFetch = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos en milisegundos

// Función para procesar los datos de llamadas y calcular métricas
function processCallData(calls) {
  if (!Array.isArray(calls)) {
    console.warn('⚠️ Expected array of calls, got:', typeof calls);
    return {
      total_calls: 0,
      inbound: 0,
      outbound: 0,
      by_status: {},
      by_disconnection_reason: {}
    };
  }

  const metrics = {
    total_calls: calls.length,
    inbound: 0,
    outbound: 0,
    by_status: {},
    by_disconnection_reason: {}
  };

  calls.forEach(call => {
    // Los datos de Supabase vienen directamente
    const callData = call;
    
    // Inbound vs Outbound (puede ser NULL en la BD)
    const direction = callData.direction || null;
    if (direction === 'inbound') {
      metrics.inbound++;
    } else if (direction === 'outbound') {
      metrics.outbound++;
    }

    // Por status de llamada (puede ser NULL)
    const status = callData.call_status || null;
    const statusKey = status || 'sin_status';
    metrics.by_status[statusKey] = (metrics.by_status[statusKey] || 0) + 1;

    // Por disconnection reason (puede ser NULL)
    const reason = callData.disconnection_reason || null;
    const reasonKey = reason || 'sin_razon';
    metrics.by_disconnection_reason[reasonKey] = (metrics.by_disconnection_reason[reasonKey] || 0) + 1;
  });

  return metrics;
}

// Endpoint para obtener métricas
app.get('/api/metrics', async (req, res) => {
  try {
    const now = Date.now();
    
    // Si hay cache válido, retornarlo
    if (cachedData && lastFetch && (now - lastFetch) < CACHE_DURATION) {
      console.log('Returning cached data');
      return res.json({
        data: cachedData,
        cached: true,
        lastUpdate: new Date(lastFetch).toISOString()
      });
    }

    // Consultar datos de Supabase
    console.log('🔄 Fetching fresh data from Supabase...');
    console.log('📊 Table:', SUPABASE_TABLE);
    
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ 
        error: 'Supabase not configured',
        message: 'Please verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file'
      });
    }
    
    // Obtener todas las llamadas de Supabase (sin límite)
    // Supabase por defecto limita a 1000, necesitamos obtener todas las páginas
    let allCalls = [];
    let page = 0;
    const pageSize = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data: calls, error } = await supabase
        .from(SUPABASE_TABLE)
        .select('*')
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error('❌ Error fetching page', page, ':', error);
        throw new Error(`Supabase error: ${error.message}`);
      }

      if (calls && calls.length > 0) {
        allCalls = allCalls.concat(calls);
        console.log(`📄 Fetched page ${page + 1}: ${calls.length} calls (Total so far: ${allCalls.length})`);
        
        // Si obtuvimos menos de pageSize, significa que no hay más páginas
        if (calls.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }

    const calls = allCalls;
    
    console.log('✅ Data fetched from Supabase');
    console.log('📈 Total calls:', calls ? calls.length : 0);
    
    if (!calls || calls.length === 0) {
      console.log('⚠️ No calls found in database');
      console.log('💡 Tip: Make sure you have data in the retell_calls table');
      
      // Retornar métricas vacías pero válidas
      const emptyMetrics = {
        total_calls: 0,
        inbound: 0,
        outbound: 0,
        by_status: {},
        by_disconnection_reason: {}
      };
      
      cachedData = emptyMetrics;
      lastFetch = now;
      
      return res.json({
        data: emptyMetrics,
        cached: false,
        lastUpdate: new Date(lastFetch).toISOString(),
        warning: 'No calls found in database'
      });
    }
    
    console.log('📋 Sample call:', JSON.stringify(calls[0], null, 2));

    // Procesar los datos de llamadas
    const processedMetrics = processCallData(calls || []);
    
    console.log('Processed metrics:', {
      total: processedMetrics.total_calls,
      inbound: processedMetrics.inbound,
      outbound: processedMetrics.outbound
    });

    // Actualizar cache con métricas procesadas
    cachedData = processedMetrics;
    lastFetch = now;

    res.json({
      data: cachedData,
      cached: false,
      lastUpdate: new Date(lastFetch).toISOString()
    });
  

  } catch (error) {
    console.error('❌ Error fetching metrics:');
    console.error('   Message:', error.message);
    console.error('   Details:', error.details || error.code);
    
    // Si hay error pero tenemos cache, devolver cache con warning
    if (cachedData) {
      return res.json({
        data: cachedData,
        cached: true,
        warning: 'Using cached data due to fetch error',
        lastUpdate: new Date(lastFetch).toISOString()
      });
    }

    res.status(500).json({ 
      error: 'Failed to fetch metrics',
      message: error.message,
      details: error.details || 'Unknown error'
    });
  }
});

// Endpoint para forzar refresh
app.post('/api/refresh', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ 
        error: 'Supabase not configured',
        message: 'Please verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file'
      });
    }

    console.log('🔄 Force refreshing data from Supabase...');
    
    // Obtener todas las llamadas de Supabase (sin límite)
    let allCalls = [];
    let page = 0;
    const pageSize = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data: calls, error } = await supabase
        .from(SUPABASE_TABLE)
        .select('*')
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error('❌ Error fetching page', page, ':', error);
        throw new Error(`Supabase error: ${error.message}`);
      }

      if (calls && calls.length > 0) {
        allCalls = allCalls.concat(calls);
        console.log(`📄 Fetched page ${page + 1}: ${calls.length} calls (Total so far: ${allCalls.length})`);
        
        if (calls.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }

    const calls = allCalls;

    // Procesar los datos de llamadas
    const processedMetrics = processCallData(calls || []);
    
    cachedData = processedMetrics;
    lastFetch = Date.now();

    res.json({
      success: true,
      data: cachedData,
      lastUpdate: new Date(lastFetch).toISOString()
    });

  } catch (error) {
    console.error('Error refreshing metrics:', error.message);
    res.status(500).json({ 
      error: 'Failed to refresh metrics',
      message: error.message 
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    uptime: process.uptime(),
    cacheStatus: cachedData ? 'populated' : 'empty',
    lastFetch: lastFetch ? new Date(lastFetch).toISOString() : null
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔧 API: http://localhost:${PORT}/api/metrics`);
  console.log(`💾 Cache duration: ${CACHE_DURATION / 1000} seconds`);
  console.log(`🗄️  Supabase table: ${SUPABASE_TABLE}`);
});
