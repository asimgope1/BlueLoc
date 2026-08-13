import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Dimensions,
  NativeEventEmitter,
  NativeModules,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
  Platform,
  BackHandler,
} from 'react-native';
import DeviceList1 from './DeviceList1';
import RadarAnimation from './RadarAnimation';
import CustomAlertModal from './CustomAlertModal';
import BleManager from 'react-native-ble-manager';
import {Buffer} from 'buffer';
import {SafeAreaView} from 'react-native-safe-area-context';

const BluetoothScanner = ({navigation, route}) => {
  const title = route?.params?.title || 'Search Bluetooth Device';
  const deviceGroup = route?.params?.deviceGroup || 'TMB';
  const flow = route?.params?.flow || 'write';
  const showOTA = route?.params?.showOTA ?? false;

  const [scanning, setScanning] = useState(false);
  const [isSearching, setIsSearching] = useState(true);
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [services, setServices] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    buttons: [{text: 'OK'}],
  });

  const showAlert = (titleMessage, message, buttons = [{text: 'OK'}]) => {
    setAlertConfig({visible: true, title: titleMessage, message, buttons});
  };

  const hideAlert = () => {
    setAlertConfig(prev => ({...prev, visible: false}));
  };

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [navigation]);

  useEffect(() => {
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

    const initAndScan = async () => {
      BleManager.start({showAlert: false});
      await requestPermissions();
      try {
        await BleManager.enableBluetooth();
      } catch (error) {
        console.warn('Bluetooth enable warning:', error);
      }
      scanAndConnect();
    };

    initAndScan();

    return () => {
      discoverListener.remove();
      stopListener.remove();
      disconnectListener.remove();
    };
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        if (Platform.Version >= 31) {
          await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ]);
        } else {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          );
        }
      } catch (err) {
        console.warn('Permission error:', err);
      }
    }
  };

  const handleDiscoverPeripheral = peripheral => {
    const rawName =
      peripheral.name || peripheral.advertising?.localName || '';

    if (rawName.toUpperCase().startsWith('EPSUM')) {
      setDevices(prevDevices => {
        const exists = prevDevices.some(dev => dev.id === peripheral.id);
        if (!exists) {
          return [...prevDevices, {...peripheral, name: rawName, resolvedName: rawName}];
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
    console.log('Disconnected peripheral:', data);
    resetConnection();
  };

  const resetConnection = () => {
    setConnectedDevice(null);
    setServices([]);
    setCharacteristics([]);
  };

  const scanAndConnect = useCallback(async () => {
    console.log('Starting scan');
    setIsSearching(true);
    setScanning(true);
    setDevices([]);
    try {
      await BleManager.scan([], 10, true);
    } catch (error) {
      console.warn('Error during scan:', error);
      setScanning(false);
      setIsSearching(false);
    }
  }, []);

  const connectToDevice = useCallback(
    async device => {
      if (!device || !device.id) {
        showAlert('Error', 'Invalid device selection.');
        return;
      }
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
          const servicesData = await BleManager.retrieveServices(deviceId);
          const filteredCharacteristics = (servicesData.characteristics || []).filter(
            char => char.service !== '1800' && char.service !== '1801',
          );

          setConnectedDevice(deviceId);
          setServices(servicesData.services || []);
          setCharacteristics(filteredCharacteristics);

          navigation.navigate('DeviceConnectedScreen', {
            device,
            deviceGroup,
            flow,
            showOTA,
            services: servicesData.services || [],
            characteristics: filteredCharacteristics,
          });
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
    [connectedDevice, deviceGroup, flow, showOTA, navigation],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Go back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{title}</Text>

        <TouchableOpacity
          onPress={scanAndConnect}
          disabled={scanning}
          style={styles.rescanHeaderButton}>
          <Text style={[styles.rescanText, scanning && {opacity: 0.5}]}>
            {scanning ? '...' : 'Scan'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bodyContainer}>
        {/* Radar Scanning View */}
        <RadarAnimation isSearching={isSearching} />

        {/* Device List Section */}
        <View style={styles.listContainer}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeader}>Available Devices ({devices.length})</Text>
            <TouchableOpacity onPress={scanAndConnect} disabled={scanning}>
              <Text style={styles.rescanLink}>{scanning ? 'Scanning...' : '↻ Rescan'}</Text>
            </TouchableOpacity>
          </View>

          <DeviceList1
            devices={devices}
            onConnect={connectToDevice}
            connectedDevice={connectedDevice}
            isLoading={isLoading}
          />
        </View>
      </View>

      <CustomAlertModal
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000865',
    paddingHorizontal: 16,
    paddingVertical: 16,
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    flex: 1,
  },
  rescanHeaderButton: {
    paddingLeft: 12,
    paddingVertical: 4,
  },
  rescanText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  bodyContainer: {
    flex: 1,
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000865',
  },
  rescanLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000865',
  },
});

export default BluetoothScanner;
