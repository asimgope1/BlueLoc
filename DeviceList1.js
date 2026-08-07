import React, {useState, useEffect, useCallback} from 'react';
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
        <Text style={{ color: '#aaa', fontSize: 16 }}>{isOpen ? '▴' : '▾'}</Text>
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
  isConnecting,
  connectedDevice,
  services,
  characteristics,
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

  const handleScan = scannedData => {
    if (typeof scannedData === 'string') {
      try {
        scannedData = JSON.parse(scannedData);
      } catch (e) {
        Alert.alert('Error', 'Invalid QR code data.');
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
      Alert.alert('Error', 'Invalid QR code data.');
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
    Alert.alert('Disconnected', 'The device has been disconnected.');
    setTimeout(() => {
      setIsLoading(false);
    }, 2000);
  };

  useEffect(() => {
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

  const renderItem = useCallback(({item}) => {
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

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.connectButton}
            onPress={() => onConnect(item)}
            accessibilityLabel={`Connect to ${
              item.resolvedName || item.advertising?.localName || 'Unknown'
            }`}>
            {isConnecting && connectedDevice === item.id ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.buttonText}>
                {connectedDevice === item.id ? 'Disconnect' : 'Connect'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {connectedDevice === item.id && (
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.writeButton}
              onPress={openModal}
              accessibilityLabel={`Write characteristic for ${
                item.resolvedName || item.advertising?.localName || 'Unknown'
              }`}>
              <Text style={styles.buttonText}>Write</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }, [onConnect, isConnecting, connectedDevice, openModal]);

  const sendData = async () => {
    setIsLoading(true);

    if (!connectedDevice) {
      console.warn('No connected device. Cannot send data.');
      setIsLoading(false);
      return;
    }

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

    // --- Single-key fields: Topic, ADXL Sleep, Port, Frequency, Sleep Iterations, Speed Limit, Bluetooth GPS
    ['0006', '0007', '0008', '0009', '0010', '0014', '0015'].forEach(key => {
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

    try {
      for (const [characteristicKey, value] of Object.entries(valuesToSend)) {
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
        }

        await delay(1000);
      }
    } catch (err) {
      console.error('❌ General error during write process:', err);
    } finally {
      setIsLoading(false);
      setInputValues({});
      setAdxlSleepValue(4);
      setFreqValue(10000);
      setModalVisible(false);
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


            {/* 1: Broker ID (URL) → 0001, 0002, 0003 */}
            <Text style={styles.fieldHeader}>1. Broker ID</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Broker ID / URL (e.g. tcp://185.190.143.5)"
              placeholderTextColor="#aaa"
              value={inputValues.url || ''}
              onChangeText={handleTextInputChange}
              maxLength={57}
            />

            {/* APN → 0004, 0005 */}
            <Text style={styles.fieldHeader}>APN</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter APN"
              placeholderTextColor="#aaa"
              value={(inputValues['0004'] || '') + (inputValues['0005'] || '')}
              onChangeText={text => {
                setInputValues(prev => ({
                  ...prev,
                  '0004': text.slice(0, 19),
                  '0005': text.length > 19 ? text.slice(19, 38) : '',
                }));
                if (text.length > 38) {
                  Alert.alert('Error', 'APN exceeds maximum length of 38 bytes.');
                }
              }}
              maxLength={38}
            />

            {/* 6: Topic → 0006 */}
            <Text style={styles.fieldHeader}>6. Topic</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Topic (e.g. QGB2pJ0MZa/ack)"
              placeholderTextColor="#aaa"
              value={inputValues['0006'] || ''}
              onChangeText={text => {
                if (text.length <= 19) {
                  setInputValues(prev => ({...prev, '0006': text}));
                } else {
                  Alert.alert('Error', 'Topic exceeds maximum length of 19 bytes.');
                }
              }}
              maxLength={19}
            />

            {/* 7: ADXL Sleep Time → 0007 */}
            <Text style={styles.fieldHeader}>7. ADXL Sleep</Text>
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

            {/* 8: PORT → 0008 */}
            <Text style={styles.fieldHeader}>8. Port</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Port (e.g. 1885)"
              placeholderTextColor="#aaa"
              keyboardType="numeric"
              value={inputValues['0008'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0008': text}))
              }
              maxLength={10}
            />

            {/* 9: Frequency → 0009 */}
            <Text style={styles.fieldHeader}>9. Frequency</Text>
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

            {/* 10: Deep Sleep → 0010 */}
            <Text style={styles.fieldHeader}>10. Deep Sleep</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Deep Sleep / iterations (e.g. 50)"
              placeholderTextColor="#aaa"
              keyboardType="numeric"
              value={inputValues['0010'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0010': text}))
              }
              maxLength={15}
            />

            {/* 11-13: Phone Numbers → 0011–0013 */}
            {[
              {label: '11. Number 1', key: '0011'},
              {label: '12. Number 2', key: '0012'},
              {label: '13. Number 3', key: '0013'},
            ].map(({label, key}) => (
              <View key={key}>
                <Text style={styles.fieldHeader}>{label}</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter number with country code (+91XXXXXXXXXX)"
                  placeholderTextColor="#aaa"
                  keyboardType="phone-pad"
                  value={inputValues[key] || ''}
                  onChangeText={text =>
                    setInputValues(prev => ({...prev, [key]: text}))
                  }
                  maxLength={13}
                />
              </View>
            ))}

            {/* 14: Emergency Number → 0014 */}
            <Text style={styles.fieldHeader}>14. Emergency Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Emergency Number (+91XXXXXXXXXX)"
              placeholderTextColor="#aaa"
              keyboardType="phone-pad"
              value={inputValues['0014'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0014': text}))
              }
              maxLength={13}
            />

            {/* 15: Speed → 0015 */}
            <Text style={styles.fieldHeader}>15. Speed</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Speed"
              placeholderTextColor="#aaa"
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
              <Text style={styles.buttonText}>
                {isLoading ? 'Sending Data...' : 'Send Data'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>


      {/* Loading Overlay */}
      <Modal transparent={true} animationType="fade" visible={isLoading}>
        <View style={styles.modalOverlay}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  listContainer: {
    padding: 10,
  },
  deviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  deviceText: {
    color: '#000000',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 4,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  connectButton: {
    backgroundColor: '#000865',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flex: 1,
    marginRight: 5,
    alignItems: 'center',
  },
  writeButton: {
    backgroundColor: '#000865',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flex: 1,
    marginLeft: 5,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
    alignSelf: 'center',
  },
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
    backgroundColor: '#121212',
  },
  modalHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
    backgroundColor: '#181818',
  },
  modalTitleText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  modalScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 60,
  },
  fieldHeader: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 14,
    color: '#e5e5e5',
  },
  input: {
    borderColor: '#444',
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 8,
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    backgroundColor: '#1a1a1a',
    fontSize: 15,
  },
  dropdown: {
    marginBottom: 8,
    backgroundColor: '#1a1a1a',
    borderColor: '#444',
    borderWidth: 1,
    borderRadius: 8,
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownContainer: {
    backgroundColor: '#1a1a1a',
    borderColor: '#444',
    borderWidth: 1,
    borderRadius: 8,
    width: '100%',
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  dropdownText: {
    color: '#ffffff',
    fontSize: 15,
  },
  dropdownSelectedText: {
    color: '#4da6ff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  dropdownSelectedItem: {
    backgroundColor: '#2a2a2a',
  },
  sendButton: {
    backgroundColor: '#007AFF',
    padding: 14,
    width: '100%',
    borderRadius: 8,
    marginTop: 24,
    marginBottom: 20,
    alignItems: 'center',
  },
  closeButton: {
    backgroundColor: '#007AFF',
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
});

export default DeviceList1;
