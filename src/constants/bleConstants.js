export const BLE_CONFIG = {
  SCAN_DURATION_SECONDS: 20,
  TARGET_PREFIXES: ['epsum', 'tmb', 'tma'],
  MAX_RETRIES: 3,
  CHUNK_SIZE_BYTES: 240,
  WRITE_DELAY_MS: 500,
};

export const CHARACTERISTIC_KEYS = {
  BROKER_ID_P1: '0001',
  BROKER_ID_P2: '0002',
  BROKER_ID_P3: '0003',
  APN_P1: '0004',
  APN_P2: '0005',
  TOPIC: '0006',
  ADXL_SLEEP: '0007',
  PORT: '0008',
  FREQUENCY: '0009',
  EMERGENCY_NUM_1: '0010',
  EMERGENCY_NUM_2: '0011',
  EMERGENCY_NUM_3: '0012',
  EMERGENCY_NUM_4: '0013',
  SPEED_TMB: '0014',
  SPEED_TMA: '0015',
};

export const FIELD_LABELS = {
  '0001': 'Broker ID (Part 1)',
  '0002': 'Broker ID (Part 2)',
  '0003': 'Broker ID (Part 3)',
  '0004': 'APN (Part 1)',
  '0005': 'APN (Part 2)',
  '0006': 'MQTT Topic',
  '0007': 'ADXL Sleep Time',
  '0008': 'Port',
  '0009': 'Transmission Frequency',
  '0010': 'Emergency Number 1',
  '0011': 'Emergency Number 2',
  '0012': 'Emergency Number 3',
  '0013': 'Emergency Number 4',
  '0014': 'Speed Limit (TMB)',
  '0015': 'Speed Limit (TMA)',
};

export const ADXL_OPTIONS = [
  {label: '4 min', value: '4'},
  {label: '8 min', value: '8'},
  {label: '12 min', value: '12'},
  {label: '16 min', value: '16'},
];

export const FREQ_OPTIONS = [
  {label: '10 seconds', value: '10'},
  {label: '30 seconds', value: '30'},
  {label: '1 minute', value: '60'},
  {label: '5 minutes', value: '300'},
  {label: '10 minutes', value: '600'},
  {label: '30 minutes', value: '1800'},
];

export const OTA_UUIDS = {
  SERVICE: '0000fe20-cc7a-482a-984a-7f2ed5b3e58f',
  BASE_ADDR: '0000fe22-8e22-4541-9d4c-21edae82ed19',
  CONFIRM: '0000fe23-8e22-4541-9d4c-21edae82ed19',
  RAW_DATA: '0000fe24-8e22-4541-9d4c-21edae82ed19',
};
