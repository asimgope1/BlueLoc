import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import {Buffer} from 'buffer';
import {SafeAreaView} from 'react-native-safe-area-context';
import QRSCANNER from './QRSCANNER';
import CustomAlertModal from './CustomAlertModal';


const CustomSelect = ({ value, items, isOpen, setIsOpen, onSelect, placeholder }) => {
  const selectedItem = items.find(item => item.value === value);
  return (
    <View style={{ width: '100%', alignSelf: 'stretch', marginBottom: 8 }}>

      <TouchableOpacity
        style={styles.dropdown}
        onPress={() => setIsOpen(!isOpen)}>
        <Text style={styles.dropdownText}>
          {selectedItem ? selectedItem.label : placeholder}
        </Text>
        <Text style={{ color: '#000865', fontSize: 16 }}>{isOpen ? '▴' : '▾'}</Text>
      </TouchableOpacity>
      {isOpen && (
        <View style={styles.dropdownContainer}>
          {items.map((item, idx) => (
            <TouchableOpacity
              key={item.value}
              style={[
                styles.dropdownItem,
                item.value === value && styles.dropdownSelectedItem,
                idx === items.length - 1 && { borderBottomWidth: 0 }
              ]}
              onPress={() => {
                onSelect(item.value);
                setIsOpen(false);
              }}>
              <Text
                style={[
                  styles.dropdownText,
                  item.value === value && styles.dropdownSelectedText
                ]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const DeviceList1 = ({
  devices,
  onConnect,
  onViewDetails,
  onRead,
  onWrite,
  onUploadCode,
  isConnecting,
  connectedDevice,
  services,
  characteristics,
  showOTA = false,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [inputValues, setInputValues] = useState({});
  const [readValue, setReadValue] = useState(null);

  // ADXL Sleep Time dropdown
  const [adxlDropdownOpen, setAdxlDropdownOpen] = useState(false);
  const [adxlSleepValue, setAdxlSleepValue] = useState(4);

  const [freqDropdownOpen, setFreqDropdownOpen] = useState(false);
  const [freqValue, setFreqValue] = useState(10);

  const [isConnected, setIsConnected] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [configStatusMap, setConfigStatusMap] = useState({});
  const [writeProgress, setWriteProgress] = useState(0);
  const [currentWriteField, setCurrentWriteField] = useState('');
  const [writeStats, setWriteStats] = useState({ current: 0, total: 0 });

  const FIELD_NAMES = {
    '0001': 'Broker ID',
    '0002': 'Broker ID (Part 2)',
    '0003': 'Broker ID (Part 3)',
    '0004': 'APN',
    '0005': 'APN (Part 2)',
    '0006': 'Topic',
    '0007': 'ADXL Sleep Time',
    '0008': 'Port',
    '0009': 'Frequency',
    '0010': 'Deep Sleep',
    '0011': 'Number 1',
    '0012': 'Number 2',
    '0013': 'Number 3',
    '0014': 'Emergency Number',
    '0015': 'Speed',
  };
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

  const handleScan = scannedData => {
    if (typeof scannedData === 'string') {
      try {
        scannedData = JSON.parse(scannedData);
      } catch (e) {
        showAlert('Error', 'Invalid QR code data.');
        return;
      }
    }

    if (scannedData && typeof scannedData === 'object') {
      const {url, apn, topic, sleepTime, port, freq, sleepIterations, deepSleep, spd, gpsModel, bluetoothGps} =
        scannedData;
      const sanitizedUrl = (url || '').trim();
      setInputValues(prev => ({
        ...prev,
        '0001': sanitizedUrl.slice(0, 19),
        '0002': sanitizedUrl.length > 19 ? sanitizedUrl.slice(19, 38) : '',
        '0003': sanitizedUrl.length > 38 ? sanitizedUrl.slice(38) : '',
        '0004': apn ? apn.slice(0, 19) : '',
        '0005': apn && apn.length > 19 ? apn.slice(19, 38) : '',
        '0006': topic ? topic.slice(0, 19) : '',
        '0007': sleepTime ? sleepTime.toString() : '4',
        '0008': port ? port.toString() : '',
        '0009': freq ? (parseInt(freq, 10) > 1000 ? (parseInt(freq, 10) / 1000).toString() : freq.toString()) : '10',
        '0010': sleepIterations ? sleepIterations.toString() : (deepSleep ? deepSleep.toString() : ''),
        '0015': gpsModel || bluetoothGps || 'Model 34',
        '0017': spd ? spd.toString() : '',
        url: sanitizedUrl,
      }));
      setAdxlDropdownOpen(false);
      setFreqDropdownOpen(false);
    } else {
      showAlert('Error', 'Invalid QR code data.');
    }
  };

  const connectableDevices = devices?.filter(
    (device, index, self) =>
      device.advertising?.isConnectable !== false &&
      index === self.findIndex(d => d.id === device.id),
  );

  const handleDisconnect = () => {
    setIsLoading(true);
    setIsConnected(false);
    showAlert('Disconnected', 'The device has been disconnected.');
    setTimeout(() => {
      setIsLoading(false);
    }, 2000);
  };

  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (connectedDevice) {
        setIsConnected(true);
      }
      return;
    }
    if (connectedDevice) {
      setIsConnected(true);
    } else {
      handleDisconnect();
    }
  }, [connectedDevice]);

  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  const handleTextInputChange = text => {
    const limitedText = text.trim().slice(0, 57);
    setInputValues(prev => ({
      ...prev,
      '0001': limitedText.slice(0, 19),
      '0002': limitedText.slice(19, 38),
      '0003': limitedText.slice(38, 57),
      url: limitedText,
    }));
    if (text.length > 57) {
      Alert.alert('Error', 'URL exceeds maximum length of 57 bytes.');
    }
  };

  const openModal = useCallback(() => {
    setInputValues(prev => ({
      ...prev,
      '0007': prev['0007'] !== undefined ? prev['0007'] : '4',
      '0009': prev['0009'] !== undefined ? prev['0009'] : '10',
    }));
    setModalVisible(true);
  }, []);

  const getWriteButtonText = status => {
    if (status === 'configured') return '↻ Update Configuration';
    if (status === 'failed') return '↻ Retry Write';
    if (status === 'writing') return '⟳ Writing...';
    return '✎ Write Configuration';
  };

  const renderItem = useCallback(({item}) => {
    const isConnectedDevice = connectedDevice === item.id;
    const configStatus = configStatusMap[item.id] || 'not_configured';

    return (
      <View style={styles.deviceCard}>
        <Text style={styles.deviceText}>ID: {item.id}</Text>
        <Text style={styles.deviceText}>RSSI: {item.rssi}</Text>
        <Text style={styles.deviceText}>
          Name:{' '}
          {item.resolvedName ||
            item.name ||
            item.advertising?.localName ||
            item.id}
        </Text>

        {isConnectedDevice && (
          <View style={styles.statusContainer}>
            {configStatus === 'not_configured' && (
              <View style={styles.statusBadgeNotConfigured}>
                <Text style={styles.statusDotAmber}>●</Text>
                <Text style={styles.statusTextAmber}>NOT CONFIGURED</Text>
              </View>
            )}

            {configStatus === 'writing' && (
              <View style={styles.statusBadgeWriting}>
                <ActivityIndicator size="small" color="#000865" style={{marginRight: 6}} />
                <Text style={styles.statusTextWriting}>Writing...</Text>
              </View>
            )}

            {configStatus === 'configured' && (
              <View>
                <View style={styles.statusBadgeConfigured}>
                  <Text style={styles.statusCheckGreen}>✓</Text>
                  <Text style={styles.statusTextGreen}>CONFIGURED</Text>
                </View>
                <Text style={styles.helperTextGreen}>
                  Configuration written successfully
                </Text>
              </View>
            )}

            {configStatus === 'failed' && (
              <View style={styles.statusBadgeFailed}>
                <Text style={styles.statusCrossRed}>✕</Text>
                <Text style={styles.statusTextRed}>WRITE FAILED</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.connectButton}
            onPress={() => onConnect(item)}
            accessibilityLabel={`Connect to ${
              item.resolvedName || item.advertising?.localName || 'Unknown'
            }`}>
            {isConnecting && connectedDevice === item.id ? (
              <ActivityIndicator size="small" color="#000865" />
            ) : (
              <Text style={styles.buttonText}>
                {connectedDevice === item.id ? 'Disconnect' : 'Connect'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {isConnectedDevice && (
          <>
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[
                  styles.writeButton,
                  configStatus === 'writing' && styles.disabledButton,
                  configStatus === 'failed' && styles.failedButton,
                ]}
                disabled={configStatus === 'writing'}
                onPress={openModal}
                accessibilityLabel={`Write characteristic for ${
                  item.resolvedName || item.advertising?.localName || 'Unknown'
                }`}>
                {configStatus === 'writing' ? (
                  <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'center'}}>
                    <ActivityIndicator size="small" color="#ffffff" style={{marginRight: 8}} />
                    <Text style={styles.solidButtonText}>⟳ Writing...</Text>
                  </View>
                ) : (
                  <Text
                    style={
                      configStatus === 'failed'
                        ? styles.buttonTextRed
                        : styles.solidButtonText
                    }>
                    {getWriteButtonText(configStatus)}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {showOTA && (
              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={styles.otaButton}
                  onPress={() => onUploadCode && onUploadCode(item)}
                  accessibilityLabel={`Start OTA Update for ${
                    item.resolvedName || item.advertising?.localName || 'Unknown'
                  }`}>
                  <Text style={styles.solidButtonText}>Start OTA Update</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </View>
    );
  }, [onConnect, isConnecting, connectedDevice, openModal, configStatusMap]);

  const sendData = async () => {
    setIsLoading(true);

    if (!connectedDevice) {
      console.warn('No connected device. Cannot send data.');
      setIsLoading(false);
      return;
    }

    setConfigStatusMap(prev => ({
      ...prev,
      [connectedDevice]: 'writing',
    }));

    const valuesToSend = {};

    // --- URL (0001–0003)
    const urlToUse = inputValues.url || '';
    if (urlToUse.trim().length > 0) {
      valuesToSend['0001'] = urlToUse.slice(0, 19);
      if (urlToUse.length > 19) valuesToSend['0002'] = urlToUse.slice(19, 38);
      if (urlToUse.length > 38) valuesToSend['0003'] = urlToUse.slice(38, 57);
    }

    // --- APN (0004–0005)
    const apnInput = (inputValues['0004'] || '') + (inputValues['0005'] || '');
    if (apnInput.trim().length > 0) {
      valuesToSend['0004'] = apnInput.slice(0, 19);
      if (apnInput.length > 19) valuesToSend['0005'] = apnInput.slice(19, 38);
    }

    // --- Single-key fields: Topic, ADXL Sleep, Port, Frequency, Sleep Iterations, Speed Limit (0014 Emergency Number only for TMA)
    const singleKeys = showOTA
      ? ['0006', '0007', '0008', '0009', '0010', '0014', '0015']
      : ['0006', '0007', '0008', '0009', '0010', '0015'];

    singleKeys.forEach(key => {
      const val = inputValues[key];
      if (val !== undefined && val !== null && val.toString().trim() !== '') {
        valuesToSend[key] = val.toString();
      }
    });

    // --- Phone numbers (0011–0013)
    for (let i = 11; i <= 13; i++) {
      const key = `00${i}`;
      const val = inputValues[key];
      if (val !== undefined && val !== null && val.toString().trim() !== '') {
        valuesToSend[key] = val.toString();
      }
    }

    console.log('✅ Final Combined URL:', (valuesToSend['0001'] || '') + (valuesToSend['0002'] || '') + (valuesToSend['0003'] || ''));

    const entries = Object.entries(valuesToSend);
    const totalFields = entries.length;
    let overallSuccess = totalFields > 0;
    setWriteStats({ current: 0, total: totalFields });
    setWriteProgress(0);

    try {
      let currentIndex = 0;
      for (const [characteristicKey, value] of entries) {
        currentIndex++;
        const fieldName = FIELD_NAMES[characteristicKey] || `Parameter ${characteristicKey}`;
        setCurrentWriteField(fieldName);
        setWriteStats({ current: currentIndex, total: totalFields });
        const percent = Math.round((currentIndex / totalFields) * 100);
        setWriteProgress(percent);

        const bufferValue = Buffer.from(value ?? '', 'utf-8');
        const characteristic = characteristics.find(
          c => c.characteristic === characteristicKey,
        );
        const service = services.find(s => s.uuid === characteristic?.service);

        if (!service || !characteristic) {
          console.warn(
            `Service or characteristic not found for key: ${characteristicKey}`,
          );
          continue;
        }

        console.log('📤 Writing:', {key: characteristicKey, value, hex: bufferValue.toString('hex')});

        let success = false;
        let attempts = 0;
        const maxRetries = 3;

        while (!success && attempts < maxRetries) {
          try {
            await onWrite(
              characteristicKey,
              connectedDevice,
              service.uuid,
              value,
            );
            console.log(`✅ Wrote ${characteristicKey} on attempt ${attempts + 1}`);
            success = true;
          } catch (err) {
            console.error(`❌ Failed to write ${characteristicKey} (Attempt ${attempts + 1}):`, err);
            attempts++;
            await delay(1000);
          }
        }

        if (!success) {
          console.error(`❌ Giving up on writing ${characteristicKey} after ${maxRetries} attempts.`);
          overallSuccess = false;
        }

        await delay(1000);
      }
    } catch (err) {
      console.error('❌ General error during write process:', err);
      overallSuccess = false;
    } finally {
      setIsLoading(false);
      setInputValues({});
      setAdxlSleepValue(4);
      setFreqValue(10000);
      setModalVisible(false);
      setCurrentWriteField('');

      if (overallSuccess) {
        setConfigStatusMap(prev => ({
          ...prev,
          [connectedDevice]: 'configured',
        }));
      } else {
        setConfigStatusMap(prev => ({
          ...prev,
          [connectedDevice]: 'failed',
        }));
      }
    }
  };

  return (
    <>
      <FlatList
        data={connectableDevices}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No connectable devices found.</Text>
        }
      />

      {/* Read Value Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={!!readValue}
        onRequestClose={() => setReadValue(null)}>
        <View style={styles.modalView}>
          <Text style={styles.modalText}>Read Value: {readValue}</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setReadValue(null)}>
            <Text style={styles.buttonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Write Characteristic Modal */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeaderContainer}>
            <Text style={styles.modalTitleText}>Write Configuration</Text>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCloseButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}>


            {/* Broker ID (URL) → 0001, 0002, 0003 */}
            <Text style={styles.fieldHeader}>Broker ID</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Broker ID / URL (e.g. tcp://185.190.143.5)"
              placeholderTextColor="#888"
              value={inputValues.url || ''}
              onChangeText={handleTextInputChange}
              maxLength={57}
            />

            {/* APN → 0004, 0005 */}
            <Text style={styles.fieldHeader}>APN</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter APN"
              placeholderTextColor="#888"
              value={(inputValues['0004'] || '') + (inputValues['0005'] || '')}
              onChangeText={text => {
                setInputValues(prev => ({
                  ...prev,
                  '0004': text.slice(0, 19),
                  '0005': text.length > 19 ? text.slice(19, 38) : '',
                }));
                if (text.length > 38) {
                  showAlert('Error', 'APN exceeds maximum length of 38 bytes.');
                }
              }}
              maxLength={38}
            />

            {/* Topic → 0006 */}
            <Text style={styles.fieldHeader}>Topic</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Topic (e.g. QGB2pJ0MZa/ack)"
              placeholderTextColor="#888"
              value={inputValues['0006'] || ''}
              onChangeText={text => {
                if (text.length <= 19) {
                  setInputValues(prev => ({...prev, '0006': text}));
                } else {
                  showAlert('Error', 'Topic exceeds maximum length of 19 bytes.');
                }
              }}
              maxLength={19}
            />

            {/* ADXL Sleep Time → 0007 */}
            <Text style={styles.fieldHeader}>ADXL Sleep</Text>
            <CustomSelect
              value={adxlSleepValue}
              items={[
                {label: '4 min', value: 4},
                {label: '8 min', value: 8},
                {label: '12 min', value: 12},
                {label: '16 min', value: 16},
              ]}
              isOpen={adxlDropdownOpen}
              setIsOpen={setAdxlDropdownOpen}
              onSelect={val => {
                setAdxlSleepValue(val);
                setInputValues(prev => ({...prev, '0007': val.toString()}));
              }}
              placeholder="Select ADXL Sleep Time"
            />

            {/* PORT → 0008 */}
            <Text style={styles.fieldHeader}>Port</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Port (e.g. 1885)"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={inputValues['0008'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0008': text}))
              }
              maxLength={10}
            />

            {/* Frequency → 0009 */}
            <Text style={styles.fieldHeader}>Frequency</Text>
            <CustomSelect
              value={freqValue}
              items={[
                {label: '10 seconds', value: 10},
                {label: '30 seconds', value: 30},
                {label: '1 minute',   value: 60},
                {label: '5 minutes',  value: 300},
                {label: '10 minutes', value: 600},
                {label: '30 minutes', value: 1800},
              ]}
              isOpen={freqDropdownOpen}
              setIsOpen={setFreqDropdownOpen}
              onSelect={val => {
                setFreqValue(val);
                setInputValues(prev => ({...prev, '0009': val.toString()}));
              }}
              placeholder="Select Frequency"
            />

            {/* Deep Sleep → 0010 */}
            <Text style={styles.fieldHeader}>Deep Sleep</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Deep Sleep / iterations (e.g. 50)"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={inputValues['0010'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0010': text}))
              }
              maxLength={15}
            />

            {/* Phone Numbers → 0011–0013 */}
            {[
              {label: 'Number 1', key: '0011'},
              {label: 'Number 2', key: '0012'},
              {label: 'Number 3', key: '0013'},
            ].map(({label, key}) => (
              <View key={key}>
                <Text style={styles.fieldHeader}>{label}</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter number with country code (+91XXXXXXXXXX)"
                  placeholderTextColor="#888"
                  keyboardType="phone-pad"
                  value={inputValues[key] || ''}
                  onChangeText={text =>
                    setInputValues(prev => ({...prev, [key]: text}))
                  }
                  maxLength={13}
                />
              </View>
            ))}

            {/* Emergency Number → 0014 (Only for TMA201 & TMA202) */}
            {showOTA && (
              <>
                <Text style={styles.fieldHeader}>Emergency Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter Emergency Number (+91XXXXXXXXXX)"
                  placeholderTextColor="#888"
                  keyboardType="phone-pad"
                  value={inputValues['0014'] || ''}
                  onChangeText={text =>
                    setInputValues(prev => ({...prev, '0014': text}))
                  }
                  maxLength={13}
                />
              </>
            )}

            {/* Speed → 0015 */}
            <Text style={styles.fieldHeader}>Speed</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Speed"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={inputValues['0015'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0015': text}))
              }
              maxLength={10}
            />

            <TouchableOpacity
              style={styles.sendButton}
              disabled={isLoading}
              onPress={sendData}>
              <Text style={styles.sendButtonText}>
                {isLoading ? 'Sending Data...' : 'Send Data'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>


      {/* Write Configuration Progress Preview Modal */}
      <Modal transparent={true} animationType="fade" visible={isLoading}>
        <View style={styles.writeProgressOverlay}>
          <View style={styles.writeProgressCard}>
            <Text style={styles.writeProgressTitle}>Writing Configuration...</Text>
            <Text style={styles.writeProgressDevice}>Device: {connectedDevice}</Text>

            <ActivityIndicator size="large" color="#000865" style={{marginVertical: 14}} />

            {currentWriteField ? (
              <Text style={styles.writeProgressFieldText}>
                Writing {currentWriteField} ({writeStats.current}/{writeStats.total})
              </Text>
            ) : null}

            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, {width: `${writeProgress}%`}]} />
            </View>

            <View style={styles.progressStatsRow}>
              <Text style={styles.progressStatsText}>
                {writeStats.current} of {writeStats.total} parameters sent
              </Text>
              <Text style={styles.progressPercentText}>{writeProgress}%</Text>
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
    </>
  );
};

const styles = StyleSheet.create({
  listContainer: {
    padding: 10,
  },
  deviceCard: {
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 20,
    marginVertical: 10,
    marginHorizontal: 16,
  },
  deviceText: {
    color: '#000865',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 6,
  },
  buttonContainer: {
    marginTop: 10,
  },
  connectButton: {
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    width: '100%',
  },
  writeButton: {
    backgroundColor: '#000865',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
  },
  otaButton: {
    backgroundColor: '#000865',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
  },
  buttonText: {
    color: '#000865',
    fontWeight: 'bold',
    fontSize: 16,
    alignSelf: 'center',
  },
  solidButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
    alignSelf: 'center',
  },
  statusContainer: {
    marginTop: 6,
    marginBottom: 4,
  },
  statusBadgeNotConfigured: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    borderColor: '#FFB74D',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusDotAmber: {
    color: '#E65100',
    fontSize: 12,
    marginRight: 6,
  },
  statusTextAmber: {
    color: '#E65100',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  statusBadgeWriting: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    borderColor: '#90CAF9',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusTextWriting: {
    color: '#000865',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  statusBadgeConfigured: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderColor: '#A5D6A7',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusCheckGreen: {
    color: '#2E7D32',
    fontSize: 13,
    fontWeight: 'bold',
    marginRight: 6,
  },
  statusTextGreen: {
    color: '#2E7D32',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  helperTextGreen: {
    color: '#2E7D32',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  statusBadgeFailed: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderColor: '#EF9A9A',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusCrossRed: {
    color: '#C62828',
    fontSize: 13,
    fontWeight: 'bold',
    marginRight: 6,
  },
  statusTextRed: {
    color: '#C62828',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  disabledButton: {
    opacity: 0.7,
  },
  failedButton: {
    borderColor: '#C62828',
    backgroundColor: '#FFF5F5',
  },
  buttonTextRed: {
    color: '#C62828',
    fontWeight: 'bold',
    fontSize: 16,
    alignSelf: 'center',
  },
  emptyText: {
    color: 'black',
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 20,
    fontSize: 16,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  modalHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#ffffff',
  },
  modalTitleText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000865',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#000865',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseButtonText: {
    color: '#000865',
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 16,
  },
  modalScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 60,
  },
  fieldHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
    marginTop: 16,
    color: '#000865',
  },
  input: {
    borderColor: '#000865',
    borderWidth: 1.5,
    borderRadius: 10,
    marginBottom: 8,
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#000865',
    backgroundColor: '#ffffff',
    fontSize: 15,
  },
  dropdown: {
    marginBottom: 8,
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    borderRadius: 10,
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownContainer: {
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    borderRadius: 10,
    width: '100%',
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  dropdownText: {
    color: '#000865',
    fontSize: 15,
  },
  dropdownSelectedText: {
    color: '#000865',
    fontWeight: 'bold',
    fontSize: 15,
  },
  dropdownSelectedItem: {
    backgroundColor: '#f0f4ff',
  },
  sendButton: {
    backgroundColor: '#000865',
    padding: 16,
    width: '100%',
    borderRadius: 12,
    marginTop: 24,
    marginBottom: 20,
    alignItems: 'center',
  },
  sendButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
    alignSelf: 'center',
  },
  closeButton: {
    backgroundColor: '#000865',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  writeProgressOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  writeProgressCard: {
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    alignItems: 'center',
  },
  writeProgressTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 4,
  },
  writeProgressDevice: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '500',
  },
  writeProgressFieldText: {
    fontSize: 14,
    color: '#000865',
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  progressBarTrack: {
    width: '100%',
    height: 10,
    backgroundColor: '#EBF3FF',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 4,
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

export default DeviceList1;
