import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  PermissionsAndroid,
  Dimensions,
  NativeEventEmitter,
  NativeModules,
  ActivityIndicator,
  TouchableOpacity,
  KeyboardAvoidingView,
  StatusBar,
  Platform,
  ScrollView,
  Modal,
  TextInput,
  BackHandler,
} from 'react-native';
import RNFS from 'react-native-fs';
import BleManager from 'react-native-ble-manager';
import {Buffer} from 'buffer';
import {SafeAreaView} from 'react-native-safe-area-context';
import DeviceList from './DeviceList';
import RadarAnimation from './RadarAnimation';
import CustomAlertModal from './CustomAlertModal';
import DocumentPicker, {
  DocumentPickerResponse,
  pick,
} from '@react-native-documents/picker';

const BLEScan = ({route, navigation}) => {
  const [scanning, setScanning] = useState(false);
  const [isSearching, setIsSearching] = useState(true);
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [services, setServices] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [selectedCharacteristic, setSelectedCharacteristic] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0); // percentage 0–100
  const [bytesUploaded, setBytesUploaded] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [otaStatus, setOtaStatus] = useState('ready');

  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    buttons: [{text: 'OK'}],
  });

  const showAlert = (title, message, buttons = [{text: 'OK'}]) => {
    setAlertConfig({visible: true, title, message, buttons});
  };

  const hideAlert = () => {
    setAlertConfig(prev => ({...prev, visible: false}));
  };

  const {width: WIDTH} = Dimensions.get('window');

  useEffect(() => {
    const backAction = () => {
      Alert.alert('Exit Updating', 'Are you sure you want to exit?', [
        {
          text: 'Cancel',
          onPress: () => null,
          style: 'cancel',
        },
        {
          text: 'Yes',
          onPress: () => navigation.goBack(),
        },
      ]);
      return true; // prevent default back behavior
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove(); // cleanup
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        if (Platform.Version >= 31) {
          const granted = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ]);
          const scanGranted =
            granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
            PermissionsAndroid.RESULTS.GRANTED;
          const connectGranted =
            granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
            PermissionsAndroid.RESULTS.GRANTED;
          return scanGranted && connectGranted;
        } else {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          );
          return granted === PermissionsAndroid.RESULTS.GRANTED;
        }
      } catch (err) {
        console.warn('Permission request error:', err);
        return false;
      }
    }
    return true;
  };

  const scanAndConnect = useCallback(async () => {
    try {
      console.log('Starting scan (10 seconds)');
      setIsSearching(true);
      setScanning(true);
      setDevices([]);
      await BleManager.scan([], 10, true);
    } catch (error) {
      console.warn('Error during scan:', error);
      setScanning(false);
      setIsSearching(false);
    }
  }, []);

  const handleDiscoverPeripheral = useCallback(async peripheral => {
    const name =
      peripheral.name || peripheral.advertising?.localName || '';
    const isEpsum = name.toUpperCase().startsWith('EPSUM');

    if (isEpsum) {
      setDevices(prevDevices => {
        const deviceExists = prevDevices.some(dev => dev.id === peripheral.id);
        if (!deviceExists) {
          return [...prevDevices, {...peripheral, resolvedName: name}];
        }
        return prevDevices;
      });
    }
  }, []);

  const handleStopScan = useCallback(() => {
    console.log('Scan stopped');
    setScanning(false);
    setIsSearching(false);
  }, []);

  const resetConnection = useCallback(() => {
    setConnectedDevice(null);
    setServices([]);
    setCharacteristics([]);
  }, []);

  const isInitialMount = useRef(true);

  const handleDisconnectedPeripheral = useCallback(data => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    showAlert('Disconnected', `Disconnected from device ${data.peripheral}`);
    resetConnection();
  }, [resetConnection]);

  useEffect(() => {
    let isMounted = true;

    const initBLE = async () => {
      try {
        await BleManager.start({showAlert: false});
        const hasPermissions = await requestPermissions();
        if (!hasPermissions) {
          if (isMounted) {
            showAlert(
              'Permission Required',
              'Please grant Bluetooth permissions to scan for devices.',
            );
          }
          return;
        }
        try {
          await BleManager.enableBluetooth();
        } catch (e) {
          console.warn('Bluetooth enable check failed:', e);
        }
        if (isMounted) {
          scanAndConnect();
        }
      } catch (err) {
        console.warn('BLE Init error:', err);
      }
    };

    initBLE();

    const bleManagerEmitter = new NativeEventEmitter(NativeModules.BleManager);

    const discoverListener = bleManagerEmitter.addListener(
      'BleManagerDiscoverPeripheral',
      handleDiscoverPeripheral,
    );
    const stopListener = bleManagerEmitter.addListener(
      'BleManagerStopScan',
      handleStopScan,
    );
    const disconnectListener = bleManagerEmitter.addListener(
      'BleManagerDisconnectPeripheral',
      handleDisconnectedPeripheral,
    );

    return () => {
      isMounted = false;
      discoverListener.remove();
      stopListener.remove();
      disconnectListener.remove();
    };
  }, []);

  useEffect(() => {
    const handler = BleManager.addListener(
      'BleManagerDidUpdateValueForCharacteristic',
      ({value, peripheral, characteristic, service}) => {
        const data = Buffer.from(value).toString('hex'); // or 'utf8' or raw
        console.log(
          `📨 Notification from ${peripheral} → ${characteristic}:`,
          data,
        );
      },
    );

    return () => handler.remove();
  }, []);

  const connectToDevice = useCallback(
    async device => {
      if (!device || !device.id) {
        showAlert('Error', 'Invalid device selection.');
        return;
      }
      const deviceId = device.id;
      const deviceName =
        device.name || device.advertising?.localName || 'Unknown';
      setIsLoading(true);

      try {
        if (connectedDevice === deviceId) {
          console.log('🔌 Already connected. Disconnecting...');
          await BleManager.disconnect(deviceId);
          resetConnection();
          return;
        }

        // Stop scanning before connecting to prevent BLE stack hanging
        try {
          await BleManager.stopScan();
          setScanning(false);
          setIsSearching(false);
        } catch (stopErr) {
          console.warn('⚠️ stopScan failed before connect:', stopErr);
        }

        console.log(`🔗 Connecting to ${deviceId} (${deviceName})...`);

        // Connection lifecycle with 12s timeout & 1 retry
        let connected = false;
        let attempt = 0;
        let lastError = null;

        while (!connected && attempt < 2) {
          attempt++;
          try {
            console.log(`📡 Connection attempt ${attempt}...`);
            const connectPromise = BleManager.connect(deviceId);
            const timeoutPromise = new Promise((_, reject) =>
              setTimeout(
                () => reject(new Error('Connection timed out')),
                12000,
              ),
            );
            await Promise.race([connectPromise, timeoutPromise]);
            connected = true;
          } catch (connErr) {
            lastError = connErr;
            console.warn(`⚠️ Attempt ${attempt} failed:`, connErr.message);
            if (attempt < 2) {
              await new Promise(res => setTimeout(res, 1000));
            }
          }
        }

        if (!connected) {
          throw lastError || new Error('Failed to connect to device');
        }

        // Android bonding
        if (Platform.OS === 'android' && device.bonded !== true) {
          try {
            await BleManager.createBond(deviceId);
            console.log('🔐 Bonding successful');
          } catch (bondErr) {
            console.warn('⚠️ Bonding failed:', bondErr.message);
          }
        }

        setConnectedDevice(deviceId);
        console.log('✅ Connected to', deviceId);

        // Request MTU (Android)
        if (Platform.OS === 'android') {
          try {
            const mtu = await BleManager.requestMTU(deviceId, 180);
            console.log('📶 Requested MTU:', mtu);
          } catch (err) {
            console.warn('⚠️ MTU request failed:', err.message);
          }
        }

        // Retrieve services and characteristics
        console.log('🔍 Discovering services & characteristics...');
        const servicesData = await BleManager.retrieveServices(deviceId);

        console.log('📋 Full Services & Characteristics JSON:');
        console.log(JSON.stringify(servicesData, null, 2));

        setServices(servicesData.services || []);
        setCharacteristics(servicesData.characteristics || []);

        // Verify OTA Base Address Characteristic (0xFE22)
        const otaChar = servicesData.characteristics?.find(
          c =>
            c.characteristic.toLowerCase() === UUID_BASE_ADDR.toLowerCase() &&
            c.service.toLowerCase() === SERVICE_UUID.toLowerCase(),
        );

        if (otaChar) {
          console.log('✅ Verified OTA Characteristic (0xFE22)');
        } else {
          console.warn(
            '⚠️ Connected, but OTA Base Address Characteristic (0xFE22) was not found.',
          );
        }

        // Subscribe to HR notifications if available
        const hrChar = servicesData.characteristics?.find(
          c =>
            c.service.toLowerCase() === '180d' &&
            c.characteristic.toLowerCase() === '2a37' &&
            c.properties?.includes('Notify'),
        );

        if (hrChar) {
          await BleManager.startNotification(
            deviceId,
            hrChar.service,
            hrChar.characteristic,
          );
          console.log('🔔 Subscribed to Heart Rate notifications (0x2A37)');
        }

        showAlert(
          'Connected',
          `Successfully connected to ${deviceName}\n${
            otaChar ? '✅ OTA Characteristic Verified' : '⚠️ OTA Characteristic Missing'
          }`,
        );
      } catch (error) {
        console.warn(
          '❌ Connection or service discovery failed:',
          error.message,
        );

        if (error.message?.includes('Device disconnected')) {
          console.log('🔁 Attempting cache refresh...');
          try {
            await BleManager.refreshCache(deviceId);
          } catch (refreshErr) {
            console.warn('⚠️ Cache refresh failed:', refreshErr.message);
          }
        }

        showAlert(
          'Connection Error',
          error.message || 'Failed to connect or retrieve services.',
        );
        resetConnection();
      } finally {
        setIsLoading(false);
      }
    },
    [connectedDevice],
  );


  const fetchServices = useCallback(async deviceId => {
    try {
      const servicesData = await BleManager.retrieveServices(deviceId);
      const filteredCharacteristics = servicesData.characteristics.filter(
        char => char.service !== '1800' && char.service !== '1801',
      );
      setServices(servicesData.services);
      setCharacteristics(filteredCharacteristics);
    } catch (error) {
      console.warn('Error fetching services:', error);
    }
  }, []);

  const readCharacteristic = async (serviceUUID, characteristicUUID) => {
    try {
      const readData = await BleManager.read(
        connectedDevice,
        serviceUUID,
        characteristicUUID,
      );
      const buffer = Buffer.from(readData);
      const decodedValue = buffer.toString('utf-8');
      console.log('Read value:', decodedValue);
      return decodedValue;
    } catch (error) {
      console.error('Failed to read characteristic:', error);
      Alert.alert('Error', 'Failed to read characteristic.');
    }
  };

  const formatFileSize = bytes => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const loadFirmware = async () => {
    try {
      const [res]: DocumentPickerResponse[] = await pick({
        copyTo: 'documentDirectory', // Copy file to documentDirectory on iOS or Android
        type: ['application/octet-stream'], // Restrict file types to binary files
      });

      console.log('📁 Document Picker Response:', res);

      if (
        !res.name ||
        (!res.name.endsWith('.bin') && !res.name.endsWith('.hex'))
      ) {
        showAlert(
          'Invalid file',
          'Please select a .bin or .hex firmware file.',
        );
        return null;
      }

      let filePath = res.uri;

      if (!filePath) {
        showAlert('Error', 'Could not access the selected file.');
        return null;
      }

      console.log('📂 Picked file URI:', filePath);

      // On Android, content:// URIs can't be read directly by RNFS — need to copy it
      if (Platform.OS === 'android' && filePath.startsWith('content://')) {
        const destPath = `${RNFS.DocumentDirectoryPath}/${res.name}`;
        await RNFS.copyFile(filePath, destPath); // May require permission fixes
        filePath = destPath;
        console.log('📥 Copied content:// to:', filePath);
      }

      const exists = await RNFS.exists(filePath);
      if (!exists) {
        showAlert('Error', 'File does not exist at the resolved path.');
        return null;
      }

      const base64Data = await RNFS.readFile(filePath, 'base64');
      const buffer = Buffer.from(base64Data, 'base64');

      const fileSize = buffer.length;
      const sectorSize = 8192; // 8KB
      const sectorsNeeded = Math.ceil(fileSize / sectorSize) + 4;

      return {
        name: res.name,
        size: fileSize,
        buffer: buffer,
        sectors: sectorsNeeded,
      };
    } catch (err) {
      if (isCancel(err)) {
        console.log('❌ User cancelled document picker');
      } else {
        console.error('❌ Failed to load firmware:', err.message);
        showAlert('Error', 'Failed to load firmware file.');
      }
      return null;
    }
  };

  // Define UUIDs and constants
  const SERVICE_UUID = '0000fe20-cc7a-482a-984a-7f2ed5b3e58f';
  const UUID_BASE_ADDR = '0000fe22-8e22-4541-9d4c-21edae82ed19';
  const UUID_CONFIRM = '0000fe23-8e22-4541-9d4c-21edae82ed19';
  const UUID_RAW_DATA = '0000fe24-8e22-4541-9d4c-21edae82ed19';
  const CHUNK_SIZE = 240; // Adjusted for FUOTA (Raw Data characteristic)

  // Helper: Create base address command buffer (action, address, sector count)
  const buildBaseAddressPayload = (action, address, sectors) => {
    const buffer = Buffer.alloc(5);
    buffer.writeUInt8(action, 0); // Action
    buffer.writeUIntBE(address >> 0, 1, 3); // Address (big-endian 24-bit)
    buffer.writeUInt8(sectors, 4); // Sector count
    return buffer;
  };

  // Helper: Wait for confirmation from the device
  const waitForConfirmation = targetDeviceId => {
    return new Promise((resolve, reject) => {
      const listener = BleManager.addListener(
        'BleManagerDidUpdateValueForCharacteristic',
        ({value, characteristic, peripheral}) => {
          if (
            peripheral.toLowerCase() === targetDeviceId.toLowerCase() &&
            characteristic.toLowerCase() === UUID_CONFIRM.toLowerCase()
          ) {
            const [status] = value;
            resolve(status);
            listener.remove();
          }
        },
      );

      // Timeout if no response in 5s
      setTimeout(() => {
        listener.remove();
        reject(new Error('Timeout waiting for confirmation indication'));
      }, 5000);
    });
  };

  // Main OTA function: Opens preview modal first
  const startOTAUpdate = async () => {
    const deviceId = connectedDevice;
    const otaChar = characteristics.find(
      c =>
        c.characteristic.toLowerCase() === UUID_BASE_ADDR.toLowerCase() &&
        c.service.toLowerCase() === SERVICE_UUID.toLowerCase(),
    );

    if (!deviceId || !otaChar) {
      showAlert('Error', 'No OTA characteristic or device connected.');
      return;
    }

    const fileInfo = await loadFirmware();
    if (!fileInfo) return;

    setSelectedFile(fileInfo);
    setPreviewModalVisible(true);
  };

  // Execute OTA Upload after confirmation in preview modal
  const executeOTAUpload = async () => {
    if (!selectedFile || !connectedDevice) return;
    setPreviewModalVisible(false);

    const deviceId = connectedDevice;
    const firmwareBuffer = selectedFile.buffer;

    try {
      console.log('🚀 Starting FUOTA process...');

      const baseAddrPayload = buildBaseAddressPayload(0x02, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(baseAddrPayload),
      );
      console.log('✅ Sent base address config (START upload)');

      // Step 2: Enable notifications on confirmation characteristic
      await BleManager.startNotification(deviceId, SERVICE_UUID, UUID_CONFIRM);
      console.log('🔔 Enabled notifications on CONFIRM characteristic');

      // Step 3: Wait for 0x02 confirmation
      const confirmStatus = await waitForConfirmation(deviceId);
      console.log('📩 Device confirmation status:', confirmStatus);
      if (confirmStatus !== 0x02) {
        showAlert('Error', 'Device not ready for file transfer');
        return;
      }

      setUploading(true);
      setOtaStatus('uploading');
      setBytesUploaded(0);
      setUploadProgress(0);

      // Step 4: Send firmware in 240-byte chunks
      let offset = 0;
      while (offset < firmwareBuffer.length) {
        const chunk = firmwareBuffer.slice(offset, offset + CHUNK_SIZE);
        const byteArray = Array.from(chunk);

        await BleManager.writeWithoutResponse(
          deviceId,
          SERVICE_UUID,
          UUID_RAW_DATA,
          byteArray,
          CHUNK_SIZE,
        );

        offset += CHUNK_SIZE;
        const currentBytes = Math.min(offset, firmwareBuffer.length);
        setBytesUploaded(currentBytes);

        const progressPercent = Math.min(
          100,
          Math.floor((currentBytes / firmwareBuffer.length) * 100),
        );
        setUploadProgress(progressPercent);
        console.log(`📦 Sent chunk: ${currentBytes}/${firmwareBuffer.length}`);
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      setUploading(false);

      console.log('📨 Firmware fully transferred');

      // Step 5: Send End-of-File Transfer (EOF) command (0x06)
      const eofPayload = buildBaseAddressPayload(0x06, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(eofPayload),
      );
      console.log('✅ Sent EOF command');

      // Step 6: Send File Upload Finish (0x07)
      const finishPayload = buildBaseAddressPayload(0x07, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(finishPayload),
      );
      console.log('✅ Sent File Upload Finish command');

      // Step 7: Device reboot & rescan
      setOtaStatus('restarting');
      showAlert(
        'Device Restarting',
        'Firmware configured successfully! Device is restarting. Rescanning for bluetooth devices...',
      );

      try {
        await BleManager.disconnect(deviceId);
      } catch (e) {
        console.log('Disconnect error during reboot:', e);
      }
      setConnectedDevice(null);
      setOtaStatus('ready');
      setTimeout(() => {
        scanAndConnect();
      }, 1500);
    } catch (error) {
      setUploading(false);
      setOtaStatus('ready');
      console.error('❌ FUOTA Error:', error);
      showAlert('OTA Failed', error.message);
    }
  };

  const writeCharacteristic = useCallback(
    async (characteristicUUID, deviceId, serviceUUID, value) => {
      if (!characteristicUUID || !value || !deviceId) {
        Alert.alert('Error', 'Characteristic, device, or value missing.');
        return;
      }

      try {
        const byteArray = Array.from(value).map(char => char.charCodeAt(0));
        await BleManager.writeWithoutResponse(
          deviceId,
          serviceUUID,
          characteristicUUID,
          byteArray,
          512,
        );
        Alert.alert('Success', 'Value written successfully');
      } catch (error) {
        console.warn('Write error:', error);
        Alert.alert('Error', `Write failed: ${error.message}`);
      }
    },
    [],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}>
        <ScrollView contentContainerStyle={styles.scrollViewContent}>
          {isSearching ? (
            <RadarAnimation />
          ) : (
            <>
              <View style={styles.header}>
                <Text style={styles.headerTitle}>BlueLocate</Text>
                <TouchableOpacity
                  onPress={scanAndConnect}
                  style={styles.rescanButton}>
                  <Text style={styles.rescanText}>Rescan</Text>
                </TouchableOpacity>
              </View>

              <DeviceList
                devices={devices}
                onConnect={connectToDevice}
                onViewDetails={device =>
                  Alert.alert('Device Details', JSON.stringify(device))
                }
                onRead={readCharacteristic}
                onWrite={startOTAUpdate}
                isConnecting={isLoading}
                connectedDevice={connectedDevice}
                services={services}
                characteristics={characteristics}
                setSelectedCharacteristic={setSelectedCharacteristic}
                otaStatus={otaStatus}
              />

              <Modal
                transparent={true}
                animationType="fade"
                visible={isLoading}>
                <View style={styles.modalOverlay}>
                  <ActivityIndicator size="large" color="#000865" />
                </View>
              </Modal>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* OTA Firmware File Selection Preview Modal */}
      <Modal visible={previewModalVisible} transparent animationType="slide">
        <View style={styles.previewOverlay}>
          <View style={styles.previewContainer}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle}>OTA Firmware Preview</Text>
              <TouchableOpacity
                onPress={() => setPreviewModalVisible(false)}
                style={styles.closePreviewButton}>
                <Text style={styles.closePreviewText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.previewBody}>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Target Device:</Text>
                <Text style={styles.previewValue}>{connectedDevice || '-'}</Text>
              </View>

              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Firmware File:</Text>
                <Text style={styles.previewValue}>{selectedFile?.name || '-'}</Text>
              </View>

              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>File Size:</Text>
                <Text style={styles.previewValue}>
                  {formatFileSize(selectedFile?.size)} ({selectedFile?.size?.toLocaleString()} B)
                </Text>
              </View>

              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Sectors Required:</Text>
                <Text style={styles.previewValue}>{selectedFile?.sectors} Sectors (8KB/sec)</Text>
              </View>
            </View>

            <View style={styles.previewActions}>
              <TouchableOpacity
                style={styles.cancelPreviewButton}
                onPress={() => setPreviewModalVisible(false)}>
                <Text style={styles.cancelPreviewText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmUploadButton}
                onPress={executeOTAUpload}>
                <Text style={styles.confirmUploadText}>Start Upload</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Live Upload Progress Preview Modal */}
      <Modal visible={uploading} transparent animationType="fade">
        <View style={styles.previewOverlay}>
          <View style={styles.uploadingContainer}>
            <Text style={styles.uploadingTitle}>Uploading Firmware...</Text>
            <Text style={styles.uploadingFileName}>{selectedFile?.name || 'Firmware File'}</Text>

            <ActivityIndicator size="large" color="#000865" style={{marginVertical: 16}} />

            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, {width: `${uploadProgress}%`}]} />
            </View>

            <View style={styles.progressStatsRow}>
              <Text style={styles.progressStatsText}>
                {formatFileSize(bytesUploaded)} / {formatFileSize(selectedFile?.size)}
              </Text>
              <Text style={styles.progressPercentText}>{uploadProgress}%</Text>
            </View>
          </View>
        </View>
      </Modal>

      <CustomAlertModal
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        buttons={alertConfig.buttons}
        onClose={hideAlert}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollViewContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000865',
  },
  rescanButton: {
    backgroundColor: '#000865',
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  rescanText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  input: {
    backgroundColor: '#fff',
    borderColor: '#000865',
    borderWidth: 1,
    borderRadius: 8,
    margin: 10,
    padding: 15,
    fontSize: 16,
    color: '#000865',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  previewContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 22,
    width: '100%',
    borderColor: '#000865',
    borderWidth: 1.5,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingBottom: 12,
    marginBottom: 16,
  },
  previewTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000865',
  },
  closePreviewButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#000865',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePreviewText: {
    color: '#000865',
    fontSize: 13,
    fontWeight: 'bold',
    lineHeight: 15,
  },
  previewBody: {
    marginBottom: 20,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  previewLabel: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '600',
  },
  previewValue: {
    fontSize: 14,
    color: '#000865',
    fontWeight: 'bold',
  },
  previewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelPreviewButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#000865',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 8,
  },
  cancelPreviewText: {
    color: '#000865',
    fontWeight: 'bold',
    fontSize: 15,
  },
  confirmUploadButton: {
    flex: 1,
    backgroundColor: '#000865',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginLeft: 8,
  },
  confirmUploadText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  uploadingContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    borderColor: '#000865',
    borderWidth: 1.5,
  },
  uploadingTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 4,
  },
  uploadingFileName: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '500',
  },
  progressBarTrack: {
    width: '100%',
    height: 10,
    backgroundColor: '#EBF3FF',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#000865',
    borderRadius: 6,
  },
  progressStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  progressStatsText: {
    fontSize: 13,
    color: '#555555',
    fontWeight: '600',
  },
  progressPercentText: {
    fontSize: 14,
    color: '#000865',
    fontWeight: 'bold',
  },
});

export default BLEScan;
