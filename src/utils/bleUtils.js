import {Platform, PermissionsAndroid} from 'react-native';

export const requestBlePermissions = async () => {
  if (Platform.OS !== 'android') {
    return true;
  }

  try {
    if (Platform.Version >= 31) {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      return (
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    } else {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.warn('BLE Permission request failed:', err);
    return false;
  }
};

export const stringToAsciiBytes = str => {
  if (!str) return [];
  return Array.from(str).map(char => char.charCodeAt(0));
};

export const formatByteSize = bytes => {
  if (!bytes || bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const findMatchingCharacteristic = (characteristics, shortKey) => {
  if (!characteristics || characteristics.length === 0) return null;
  const target = shortKey.toLowerCase().padStart(4, '0');

  return characteristics.find(c => {
    const cUuid = (c.characteristic || '').toLowerCase().padStart(4, '0');
    return cUuid === target || cUuid.endsWith(target) || cUuid.includes(target);
  });
};
