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
  TextInput,
} from 'react-native';
import DeviceList1 from '../components/DeviceList1';
import RadarAnimation from '../components/RadarAnimation';
import CustomAlertModal from '../components/CustomAlertModal';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [filterEpsumOnly, setFilterEpsumOnly] = useState(true);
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
    console.log('📡 [DISCOVERED PERIPHERAL]:', {
      id: peripheral.id,
      name: peripheral.name,
      localName: peripheral.advertising?.localName,
      rssi: peripheral.rssi,
      isConnectable: peripheral.advertising?.isConnectable,
    });

    const rawName =
      peripheral.name || peripheral.advertising?.localName || '';
    const displayName = rawName || `Device (${peripheral.id})`;

    setDevices(prevDevices => {
      const existingIndex = prevDevices.findIndex(dev => dev.id === peripheral.id);
      if (existingIndex === -1) {
        console.log(`➕ Added new device: "${displayName}" (${peripheral.id})`);
        return [
          ...prevDevices,
          {...peripheral, name: displayName, resolvedName: displayName},
        ];
      }
      // If we already have the device with fallback name but received a valid name now, update it
      if (rawName && (!prevDevices[existingIndex].name || prevDevices[existingIndex].name.startsWith('Device ('))) {
        const updated = [...prevDevices];
        updated[existingIndex] = {
          ...updated[existingIndex],
          ...peripheral,
          name: rawName,
          resolvedName: rawName,
        };
        return updated;
      }
      return prevDevices;
    });
  };

  const handleStopScan = () => {
    console.log('🛑 Scan stopped (Scan finished)');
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
    console.log('🚀 Starting 20s BLE scan...');
    setIsSearching(true);
    setScanning(true);
    setDevices([]);
    try {
      // 20 seconds scan duration
      await BleManager.scan([], 20, true);
      console.log('⏳ BleManager.scan started for 20 seconds.');
    } catch (error) {
      console.error('❌ Error during scan:', error);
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

  const filteredDevices = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return devices.filter(dev => {
      const devName = (dev.resolvedName || dev.name || dev.advertising?.localName || '').toLowerCase();
      const devId = (dev.id || '').toLowerCase();

      // Check EPSUM prefix filter if active
      if (filterEpsumOnly) {
        const startsWithEpsum = devName.startsWith('epsum');
        if (!startsWithEpsum) {
          return false;
        }
      }

      // Check manual search query if entered
      if (query) {
        return devName.includes(query) || devId.includes(query);
      }

      return true;
    });
  }, [devices, searchQuery, filterEpsumOnly]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar */}
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityLabel="Go back">
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          </View>

          <TouchableOpacity
            onPress={scanAndConnect}
            disabled={scanning}
            style={styles.rescanHeaderButton}>
            {scanning ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.rescanText}>Scan</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.contentSafeArea}>

      {/* Search and EPSUM Filter Bar */}
      <View style={styles.searchFilterContainer}>
        <View style={styles.searchBarWrapper}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or MAC..."
            placeholderTextColor="#888888"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Text style={styles.clearButtonText}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.filterChipRow}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              filterEpsumOnly && styles.filterChipActive,
            ]}
            onPress={() => setFilterEpsumOnly(!filterEpsumOnly)}>
            <Text
              style={[
                styles.filterChipText,
                filterEpsumOnly && styles.filterChipTextActive,
              ]}>
              {filterEpsumOnly ? '✓ Name starts with EPSUM' : '+ Show only EPSUM'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              !filterEpsumOnly && styles.filterChipActive,
            ]}
            onPress={() => setFilterEpsumOnly(false)}>
            <Text
              style={[
                styles.filterChipText,
                !filterEpsumOnly && styles.filterChipTextActive,
              ]}>
              Show All ({devices.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.bodyContainer}>
        {/* Radar Scanning View - shown when searching and no devices yet */}
        {devices.length === 0 ? (
          <View style={styles.radarWrapper}>
            <RadarAnimation />
            <Text style={styles.scanningPromptText}>
              {scanning
                ? 'Searching for nearby BLE devices...'
                : 'No BLE devices found. Tap Scan to search.'}
            </Text>
          </View>
        ) : (
          /* Device List Section */
          <View style={styles.listContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeader}>
                {filterEpsumOnly ? 'EPSUM Devices' : 'Available Devices'} ({filteredDevices.length})
              </Text>
              {scanning && (
                <View style={styles.scanningBadge}>
                  <ActivityIndicator size="small" color="#000865" style={{marginRight: 6}} />
                  <Text style={styles.scanningBadgeText}>Scanning...</Text>
                </View>
              )}
            </View>

            <DeviceList1
              devices={filteredDevices}
              onConnect={connectToDevice}
              connectedDevice={connectedDevice}
              isLoading={isLoading}
            />
          </View>
        )}
      </View>

      <CustomAlertModal
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        onClose={hideAlert}
      />
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  topSafeArea: {
    backgroundColor: '#000865',
  },
  contentSafeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000865',
    paddingHorizontal: 16,
    paddingVertical: 14,
    height: 56,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backArrow: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '600',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
  },
  rescanHeaderButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  rescanText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  searchFilterContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F5FA',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#000865',
    paddingVertical: 0,
  },
  clearButton: {
    padding: 4,
  },
  clearButtonText: {
    color: '#888888',
    fontSize: 14,
    fontWeight: 'bold',
  },
  filterChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  filterChip: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#000865',
    backgroundColor: '#ffffff',
  },
  filterChipActive: {
    backgroundColor: '#000865',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000865',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  bodyContainer: {
    flex: 1,
  },
  radarWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanningPromptText: {
    marginTop: 20,
    fontSize: 14,
    color: '#000865',
    fontWeight: '600',
    textAlign: 'center',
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
  scanningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scanningBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000865',
  },
});

export default BluetoothScanner;
