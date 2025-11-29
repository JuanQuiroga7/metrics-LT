require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

// Datos de prueba
const testCalls = [
  {
    call_id: 'test_call_1',
    from_number: '+1234567890',
    to_number: '+0987654321',
    direction: 'inbound',
    call_status: 'ended',
    disconnection_reason: 'user_hangup'
  },
  {
    call_id: 'test_call_2',
    from_number: '+1234567891',
    to_number: '+0987654322',
    direction: 'outbound',
    call_status: 'ended',
    disconnection_reason: 'call_transfer'
  },
  {
    call_id: 'test_call_3',
    from_number: '+1234567892',
    to_number: '+0987654323',
    direction: 'inbound',
    call_status: 'ended',
    disconnection_reason: 'user_hangup'
  },
  {
    call_id: 'test_call_4',
    from_number: '+1234567893',
    to_number: '+0987654324',
    direction: 'outbound',
    call_status: 'ended',
    disconnection_reason: 'agent_hangup'
  },
  {
    call_id: 'test_call_5',
    from_number: '+1234567894',
    to_number: '+0987654325',
    direction: 'inbound',
    call_status: 'ended',
    disconnection_reason: 'call_transfer'
  }
];

async function insertTestData() {
  console.log('🔄 Inserting test data...');
  
  const { data, error } = await supabase
    .from('retell_calls')
    .insert(testCalls)
    .select();

  if (error) {
    console.error('❌ Error inserting data:', error);
    console.error('   Code:', error.code);
    console.error('   Message:', error.message);
    console.error('   Details:', error.details);
  } else {
    console.log('✅ Successfully inserted', data.length, 'test calls');
    console.log('📋 Sample inserted call:', JSON.stringify(data[0], null, 2));
  }
}

insertTestData();

