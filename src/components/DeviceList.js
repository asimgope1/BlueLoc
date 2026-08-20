import React, {useState, useEffect, useRef} from 'react';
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
} from 'react-native';
import {Buffer} from 'buffer';
import DropDownPicker from 'react-native-dropdown-picker';
import QRSCANNER from './QRSCANNER';
import CustomAlertModal from './CustomAlertModal';

const DeviceList = ({
  devices,
  onConnect,
  onViewDetails,
  onRead,
  onWrite,
  isConnecting,
  connectedDevice,
  services,
  characteristics,
  otaStatus = 'ready',
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [inputValues, setInputValues] = useState({});
  const [readValue, setReadValue] = useState(null);
  const [charDropdownOpen, setCharDropdownOpen] = useState(false);
  const [writeValue, setWriteValue] = useState(4);
  const [isConnected, setIsConnected] = useState(true); // Track connection status
  const [QRCodeScanner, setQRCodeScanner] = useState(false);
  const [scannedCode, setScannedCode] = useState(null);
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
    console.log('Scanned Data:', scannedData); // Log the scanned data to check its type

    // Attempt to parse the scannedData if it's a string
    if (typeof scannedData === 'string') {
      try {
        scannedData = JSON.parse(scannedData); // Parse if it's a stringified object
        console.log('Parsed Scanned Data:', scannedData);
      } catch (e) {
        console.error('Failed to parse scanned data:', e);
        showAlert('Error', 'Invalid QR code data.');
        return;
      }
    }

    // Check if scannedData is an object and contains the expected keys
    if (scannedData && typeof scannedData === 'object') {
      const {
        url,
        apn,
        topic,
        sleepTime,
        port,
        dataRate,
        scannedData: deviceId, // Renaming scannedData to deviceId to avoid conflict
      } = scannedData;

      // Log the extracted values to ensure they are correct
      console.log('Extracted values:', {
        url,
        apn,
        topic,
        sleepTime,
        port,
        dataRate,
        deviceId,
      });

      // Safely update the input fields
      setInputValues(prev => ({
        ...prev,
        '0001': url ? url.slice(0, 19) : '', // URL first part
        '0002': url ? url.slice(19, 38) : '', // URL second part
        '0003': url ? url.slice(38) : '', // URL third part
        '0004': apn ? apn.slice(0, 19) : '', // APN first part
        '0005': apn ? apn.slice(19, 38) : '', // APN second part
        '0006': topic ? topic.slice(0, 19) : '', // TOPIC field
        '0007': sleepTime ? sleepTime.toString() : '', // Sleep Time field
        '0008': port ? port.slice(0, 19) : '', // PORT field
        '0009': dataRate ? dataRate.slice(0, 19) : '', // Data rate field
        scannedData: deviceId || '', // Device ID (if needed)
      }));

      // Optionally close the QR code scanner modal
      setQRCodeScanner(false);
      // setModalVisible(false);
    } else {
      console.error('Invalid QR code data:', scannedData);
      showAlert('Error', 'Invalid QR code data.');
    }
  };

  const connectableDevices = devices?.filter(
    (device, index, self) =>
      device.advertising?.isConnectable !== false &&
      index === self.findIndex(d => d.id === device.id),
  );

  const handleDisconnect = () => {
    setIsConnected(false);
    showAlert('Disconnected', 'The device has been disconnected.');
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

  const renderItem = ({item}) => {
    const isConnectedDevice = (connectedDevice?.id || connectedDevice) === item.id;

    return (
      <View style={styles.deviceCard}>
        <Text style={styles.deviceText}>ID: {item.id}</Text>
        <Text style={styles.deviceText}>RSSI: {item.rssi}</Text>
        <Text style={styles.deviceText}>
          Name: {item.name || item.advertising?.localName || 'Unknown'}
        </Text>

        {isConnectedDevice && (
          <View style={styles.statusContainer}>
            {otaStatus === 'uploading' ? (
              <View style={styles.statusBadgeUploading}>
                <ActivityIndicator size="small" color="#000865" style={{marginRight: 6}} />
                <Text style={styles.statusTextUploading}>⟳ UPLOADING FIRMWARE...</Text>
              </View>
            ) : otaStatus === 'restarting' ? (
              <View style={styles.statusBadgeRestarting}>
                <Text style={styles.statusDotGreen}>✓</Text>
                <Text style={styles.statusTextGreen}>DEVICE RESTARTING...</Text>
              </View>
            ) : (
              <View style={styles.statusBadgeReady}>
                <Text style={styles.statusDotGreen}>✓</Text>
                <Text style={styles.statusTextGreen}>CONNECTED & READY TO CONFIGURE</Text>
              </View>
            )}
            <Text style={styles.statusSubtext}>
              {otaStatus === 'uploading'
                ? 'Flashing firmware to device'
                : otaStatus === 'restarting'
                ? 'Device is rebooting to apply new code'
                : 'Device connected for OTA firmware update'}
            </Text>
          </View>
        )}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.connectButton}
            onPress={() => onConnect(item)}
            accessibilityLabel={`Connect to ${
              item.advertising?.localName || 'Unknown'
            }`}>
            {isConnecting && isConnectedDevice ? (
              <ActivityIndicator size="small" color="#000865" />
            ) : (
              <Text style={styles.buttonText}>
                {isConnectedDevice ? 'Disconnect' : 'Connect'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {isConnectedDevice && (
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.writeButton}
              onPress={() => onWrite()}
              accessibilityLabel={`Upload code to ${
                item.advertising?.localName || 'Unknown'
              }`}>
              <Text style={styles.buttonText}>☁ Upload Code</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  const handleTextInputChange = text => {
    // Remove any leading/trailing spaces and limit to 57 bytes before slicing
    const limitedText = text.trim().slice(0, 57);

    let chunk1 = limitedText.slice(0, 19);
    let chunk2 = limitedText.slice(19, 38);
    let chunk3 = limitedText.slice(38, 57);

    setInputValues(prev => ({
      ...prev,
      '0001': chunk1,
      '0002': chunk2,
      '0003': chunk3,
    }));

    if (text.length > 57) {
      Alert.alert('Error', 'Combined URL exceeds maximum length of 57 bytes.');
    }
  };

  const sendData = async () => {
    if (!connectedDevice) {
      console.warn('No connected device. Cannot send data.');
      return;
    }

    const valuesToSend = isConnected
      ? inputValues
      : {
          '0001': 'www.google.com'.slice(0, 19),
          '0002': 'www.google.com'.slice(19, 38),
          '0003': 'www.google.com'.slice(38, 57),
          '0004': 'testapn',
          '0006': 'testtopic',
          '0007': '4', // Sleep time default value
          '0008': '8001', // Port value default
          '0009': '2', // Data rate default
        };

    const combinedURL =
      (valuesToSend['0001'] || '') +
      (valuesToSend['0002'] || '') +
      (valuesToSend['0003'] || '');
    console.log('Combined URL to send:', combinedURL);

    const characteristicKeys = Object.keys(valuesToSend);

    for (const characteristicKey of characteristicKeys) {
      const value = valuesToSend[characteristicKey] || '';
      const bufferValue = Buffer.from(value, 'utf-8');

      console.log('Preparing to send data:', {
        characteristicKey,
        value,
        bufferValue: bufferValue.toString('hex'),
      });

      const characteristic = characteristics.find(
        c => c.characteristic === characteristicKey,
      );
      const service = services.find(s => s.uuid === characteristic?.service);

      if (service && characteristic) {
        try {
          await onWrite(
            characteristicKey,
            connectedDevice,
            service.uuid,
            bufferValue,
          );
          console.log(
            `Data successfully written for characteristic ${characteristicKey}`,
          );
          await delay(500);
        } catch (error) {
          console.error(
            `Failed to write data for characteristic ${characteristicKey}:`,
            error,
          );
        }
      } else {
        console.warn(
          `Service or characteristic not found for key: ${characteristicKey}`,
        );
      }
    }

    setInputValues({});
    setModalVisible(false);
  };
  console.log('setQRCodeScanner', scannedCode);
  console.log('inputValues', inputValues);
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

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => {
          setQRCodeScanner(false);

          setModalVisible(false);
        }}>
        {QRCodeScanner == true ? (
          <View style={styles.modalView}>
            {QRCodeScanner && <QRSCANNER onScan={handleScan} />}
          </View>
        ) : (
          <View style={styles.modalView}>
            {/* button to open QR code scanner */}
            {/* <TouchableOpacity
              style={styles.qrCodeButton}
              onPress={() => {
                setQRCodeScanner(true);
                // setModalVisible(false);
              }}>
              <Text style={styles.buttonText}>Open QR Code Scanner</Text>
            </TouchableOpacity> */}
            <Text style={styles.modalText}>Write Characteristic Values</Text>

            {/* TextInput for Characteristics 0001, 0002, 0003 */}
            <Text style={styles.header}>URL</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter URL"
              value={
                (inputValues['0001'] || '') +
                (inputValues['0002'] || '') +
                (inputValues['0003'] || '')
              }
              onChangeText={handleTextInputChange}
              maxLength={57}
            />

            <Text style={styles.header}>APN</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter APN"
              value={(inputValues['0004'] || '') + (inputValues['0005'] || '')}
              onChangeText={text => {
                let chunk1 = text.slice(0, 19);
                let chunk2 = text.slice(19, 38);

                setInputValues(prev => ({
                  ...prev,
                  '0004': chunk1,
                  '0005': chunk2,
                }));

                if (text.length > 38) {
                  Alert.alert(
                    'Error',
                    'Combined APN exceeds maximum length of 38 bytes.',
                  );
                }
              }}
              maxLength={38}
            />
            <Text style={styles.header}>TOPIC</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter TOPIC"
              value={inputValues['0006'] || ''}
              onChangeText={text => {
                if (text.length <= 19) {
                  setInputValues(prev => ({...prev, '0006': text}));
                } else {
                  Alert.alert(
                    'Error',
                    'TOPIC exceeds maximum length of 19 bytes.',
                  );
                }
              }}
              maxLength={19}
            />
            <Text style={styles.header}>Sleep Time(Min)</Text>

            <DropDownPicker
              open={charDropdownOpen}
              value={writeValue}
              items={[
                {label: '4', value: 4},
                {label: '8', value: 8},
                {label: '12', value: 12},
                {label: '16', value: 16},
              ]}
              setOpen={setCharDropdownOpen}
              onSelectItem={value => {
                setWriteValue(value.value);
                setInputValues(prev => ({
                  ...prev,
                  '0007': value.value.toString(),
                }));
              }}
              style={{
                zIndex: 3000,
                marginBottom: 15,
                backgroundColor: 'white',
                width: '80%',
                alignSelf: 'center',
              }}
              dropDownContainerStyle={{
                backgroundColor: 'white',
                borderColor: '#cccccc',
                borderWidth: 1,
                borderRadius: 8,
                width: '80%',
                alignSelf: 'center',
              }}
              placeholder="Select Sleep Time"
            />
            <Text style={styles.header}>PORT</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter Port"
              keyboardType="numeric"
              value={inputValues['0008'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0008': text}))
              }
              maxLength={19}
            />
            <Text style={styles.header}>Date Rate</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter Data Rate"
              keyboardType="numeric"
              value={inputValues['0009'] || ''}
              onChangeText={text =>
                setInputValues(prev => ({...prev, '0009': text}))
              }
              maxLength={19}
            />

            <TouchableOpacity style={styles.sendButton} onPress={sendData}>
              <Text style={styles.buttonText}>Send Data</Text>
            </TouchableOpacity>
          </View>
        )}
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
  detailsButton: {
    backgroundColor: '#5856D6',
    padding: 10,
    borderRadius: 5,
    flex: 1,
    marginLeft: 5,
    alignItems: 'center',
  },
  readButton: {
    backgroundColor: '#28A745',
    padding: 10,
    borderRadius: 5,
    flex: 1,
    marginRight: 5,
    alignItems: 'center',
  },
  writeButton: {
    backgroundColor: '#ffffff',
    borderColor: '#000865',
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    width: '100%',
  },
  buttonText: {
    color: '#000865',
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
  modalView: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignSelf: 'center',
    // alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  modalText: {
    color: 'white',
    marginBottom: 15,
    fontSize: 18,
    alignSelf: 'center',
  },
  input: {
    // height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    marginBottom: 15,
    width: '80%',
    paddingHorizontal: 10,
    color: '#fff',
    alignSelf: 'center',
  },
  closeButton: {
    backgroundColor: '#000865',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  characteristicItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 5,
  },
  characteristicText: {
    color: '#ffffff',
    fontSize: 14,
    flex: 1,
  },
  sendButton: {
    backgroundColor: '#000865',
    padding: 10,
    borderRadius: 5,
    marginTop: 15,
    alignItems: 'center',
  },
  dropdownContainer: {
    zIndex: 999,
    borderColor: '#cccccc',
    borderWidth: 1,
    width: '80%',
    alignSelf: 'center',
    justifyContent: 'center',
    color: '#000',
    marginBottom: 15,
  },
  qrCodeButton: {
    backgroundColor: '#000865',
    padding: 10,
    borderRadius: 5,
    marginTop: 15,
    alignItems: 'center',
    justifyContent: 'center',
    width: '80%',
    alignSelf: 'center',
    marginBottom: 15,
  },
  header: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: 'white',
    justifyContent: 'center',
    paddingLeft: 40,
  },
  statusContainer: {
    marginTop: 8,
    marginBottom: 6,
  },
  statusBadgeReady: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderColor: '#81C784',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusBadgeUploading: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF3FF',
    borderColor: '#000865',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusBadgeRestarting: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  statusDotGreen: {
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
  statusTextUploading: {
    color: '#000865',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  statusSubtext: {
    fontSize: 12,
    color: '#2E7D32',
    marginTop: 4,
    fontWeight: '500',
  },
});

export default DeviceList;
