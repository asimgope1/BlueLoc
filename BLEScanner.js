import React, { useState, useEffect, useCallback } from 'react';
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
  Modal,
  TextInput,
  BackHandler,
} from 'react-native';
import DeviceList1 from './DeviceList1';
import RadarAnimation from './RadarAnimation';
import CustomAlertModal from './CustomAlertModal';
import BleManager from 'react-native-ble-manager';
import { Buffer } from 'buffer';
import { useDispatch, useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  connectDevice,
  disconnectDevice,
  setServices,
  setCharacteristics,
  startConnecting,
  stopConnecting,
} from './bluetoothSlice';

const BluetoothScanner = ({ navigation, route }) => {
  const pageTitle = route?.params?.title || 'TMB101 & TMB102';
  const showOTA = route?.params?.showOTA ?? false;

  const [scanning, setScanning] = useState(false);
  const [isSearching, setIsSearching] = useState(true);
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [services, setServices] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputValue, setInputValue] = useState(''); // Input value for writing
  const [selectedCharacteristic, setSelectedCharacteristic] = useState(null); // Selected characteristic for writing
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    buttons: [{ text: 'OK' }],
  });

  const showAlert = (title, message, buttons = [{ text: 'OK' }]) => {
    setAlertConfig({ visible: true, title, message, buttons });
  };

  const hideAlert = () => {
    setAlertConfig(prev => ({ ...prev, visible: false }));
  };

  const { width: WIDTH } = Dimensions.get('window');

  const handleViewDetails = useCallback(device => {
    showAlert('Device Details', JSON.stringify(device));
  }, []);

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove(); // cleanup
  }, [navigation]);

  useEffect(() => {
    const enableBluetooth = async () => {
      try {
        await BleManager.enableBluetooth();
        console.log('Bluetooth is enabled');
      } catch (error) {
        showAlert(
          'Bluetooth Required',
          'Please enable Bluetooth to use this app.',
        );
      }
    };

    BleManager.start({ showAlert: false });
    requestPermissions();
    enableBluetooth(); // Prompt to enable Bluetooth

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
      discoverListener.remove();
      stopListener.remove();
      disconnectListener.remove();
    };
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      if (
        Object.values(granted).some(
          permission => permission !== PermissionsAndroid.RESULTS.GRANTED,
        )
      ) {
        // showAlert(
        //   'Permission Required',
        //   'Please grant all permissions to use Bluetooth features.',
        // );
      }
    }
  };

  const handleDiscoverPeripheral = peripheral => {
    const name =
      peripheral.name || peripheral.advertising?.localName || '';
    const isEpsum = name.toUpperCase().startsWith('EPSUM');

    if (isEpsum) {
      setDevices(prevDevices => {
        if (!prevDevices.find(d => d.id === peripheral.id)) {
          return [...prevDevices, { ...peripheral, resolvedName: name }];
        }
        return prevDevices;
      });
    }
  };

  const handleStopScan = () => {
    console.log('Scan stopped');
    setScanning(false);
    setIsSearching(false);
  };

  const handleDisconnectedPeripheral = data => {
    showAlert('Disconnected', `Disconnected from device ${data.peripheral}`);
    resetConnection();
  };

  const resetConnection = () => {
    setConnectedDevice(null);
    setServices([]);
    setCharacteristics([]);
  };

  const scanAndConnect = useCallback(() => {
    console.log('Starting scan');
    setIsSearching(true);
    setScanning(true);
    setDevices([]);
    BleManager.scan([], 15, true).catch(error =>
      console.warn('Error during scan:', error),
    );
  }, []);

  useEffect(() => {
    scanAndConnect();
  }, [scanAndConnect]);

  const connectToDevice = useCallback(
    async device => {
      const deviceId = device.id;
      setIsLoading(true);
      try {
        if (connectedDevice === deviceId) {
          await BleManager.disconnect(deviceId);
          resetConnection();
        } else {
          console.log('Stopping active scan before connection...');
          try {
            await BleManager.stopScan();
            setScanning(false);
            setIsSearching(false);
          } catch (scanErr) {
            console.warn('Error stopping scan:', scanErr.message);
          }

          console.log(`Connecting to ${deviceId}...`);
          await BleManager.connect(deviceId);

          if (Platform.OS === 'android' && device.bonded !== true) {
            try {
              await BleManager.createBond(deviceId);
              console.log('🔐 Bonding successful');
            } catch (bondErr) {
              console.warn('⚠️ Bonding failed:', bondErr.message);
            }
          }

          console.log('Retrieving services...');
          await fetchServices(deviceId);

          setConnectedDevice(deviceId);
          showAlert(
            'Connected',
            `Successfully connected to device ${deviceId}`,
          );
        }
      } catch (error) {
        console.warn('Connection or service retrieval failed:', error);
        if (Platform.OS === 'android') {
          try {
            await BleManager.refreshCache(deviceId);
          } catch (refreshErr) {
            console.warn('⚠️ Cache refresh failed:', refreshErr.message);
          }
        }
        showAlert('Error', 'Failed to connect to device.');
        resetConnection();
      } finally {
        setIsLoading(false);
      }
    },
    [connectedDevice, fetchServices],
  );

  const fetchServices = useCallback(async deviceId => {
    try {
      const servicesData = await BleManager.retrieveServices(deviceId);
      const filteredCharacteristics = servicesData.characteristics.filter(
        char => char.service !== '1800' && char.service !== '1801',
      );
      console.log('Services:', servicesData.services);
      console.log('Characteristics:', filteredCharacteristics);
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
      showAlert('Error', 'Failed to read characteristic.');
    }
  };

  const writeCharacteristic = useCallback(
    async (selectedCharacteristic, connectedDevice, service, inputValue) => {
      console.log('Attempting to write characteristic');
      console.log('characteristicUUID:', selectedCharacteristic);
      console.log('connectedDevice:', connectedDevice);
      console.log('inputValue:', inputValue);
      if (!selectedCharacteristic || !inputValue || !connectedDevice) {
        showAlert(
          'Error',
          'No characteristic selected or value not provided.',
        );
        return;
      }
      setIsLoading(true);

      try {
        let byteArray;
        if (Buffer.isBuffer(inputValue)) {
          byteArray = Array.from(inputValue);
        } else if (Array.isArray(inputValue)) {
          byteArray = inputValue;
        } else {
          byteArray = textStringToAsciiArray(inputValue.toString());
        }
        await BleManager.write(
          connectedDevice,
          service,
          selectedCharacteristic,
          byteArray,
          512,
        );
        setIsLoading(false);
        // Alert.alert('Success', 'Value written successfully');
      } catch (error) {
        setIsLoading(false);
        console.warn('Error writing characteristic:', error);
        Alert.alert('Error', `Failed to write value: ${error.message}`);
      }
    },
    [connectedDevice, characteristics],
  );

  const textStringToAsciiArray = str => {
    return Array.from(str).map(char => char.charCodeAt(0));
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoidingView}>
        <View style={styles.scrollViewContent}>
          {isSearching ? (
            <RadarAnimation />
          ) : (
            <>
              <View style={styles.header}>
                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  style={styles.backButton}
                  accessibilityLabel="Go back">
                  <Text style={styles.backArrow}>←</Text>
                </TouchableOpacity>

                <Text style={styles.headerTitle}>{pageTitle}</Text>

                {!isSearching ? (
                  <TouchableOpacity
                    onPress={scanAndConnect}
                    style={styles.rescanButton}>
                    <Text style={styles.rescanText}>Rescan</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={{width: 60}} />
                )}
              </View>

              <DeviceList1
                devices={devices}
                onConnect={connectToDevice}
                onViewDetails={handleViewDetails}
                onRead={readCharacteristic}
                onWrite={writeCharacteristic}
                onUploadCode={device => navigation.navigate('BLEScan', { connectedDevice: device.id })}
                isConnecting={isLoading}
                connectedDevice={connectedDevice}
                services={services}
                characteristics={characteristics}
                setSelectedCharacteristic={setSelectedCharacteristic}
                showOTA={showOTA}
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
        </View>
      </KeyboardAvoidingView>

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
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000865',
  },
  backButton: {
    paddingRight: 12,
    paddingVertical: 4,
  },
  backArrow: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    flex: 1,
  },
  rescanButton: {
    backgroundColor: 'transparent',
    borderColor: '#ffffff',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  rescanText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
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
});

export default BluetoothScanner;
