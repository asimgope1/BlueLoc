import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  BackHandler,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import BleManager from 'react-native-ble-manager';
import CustomAlertModal from '../components/CustomAlertModal';

const ADXL_OPTIONS = [
  {label: '4 min', value: '4'},
  {label: '8 min', value: '8'},
  {label: '12 min', value: '12'},
  {label: '16 min', value: '16'},
];

const FREQ_OPTIONS = [
  {label: '10 seconds', value: '10'},
  {label: '30 seconds', value: '30'},
  {label: '1 minute', value: '60'},
  {label: '5 minutes', value: '300'},
  {label: '10 minutes', value: '600'},
  {label: '30 minutes', value: '1800'},
];

const WriteConfigurationScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const device = route?.params?.device || {};
  const deviceGroup = route?.params?.deviceGroup || 'TMB';
  const showOTA = route?.params?.showOTA ?? false;
  const isTMA = deviceGroup === 'TMA' || showOTA;
  const speedKey = isTMA ? '0015' : '0014';

  const connectedDevice = device?.id || (typeof device === 'string' ? device : null);
  const services = route?.params?.services || [];
  const characteristics = route?.params?.characteristics || [];

  const [inputValues, setInputValues] = useState({
    url: '',
    '0004': '',
    '0005': '',
    '0006': '',
    '0007': '4',
    '0008': '',
    '0009': '10',
    '0010': '',
    '0011': '',
    '0012': '',
    '0013': '',
    '0014': '',
    '0015': '',
  });

  const [adxlModalOpen, setAdxlModalOpen] = useState(false);
  const [freqModalOpen, setFreqModalOpen] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [writeStats, setWriteStats] = useState({current: 0, total: 0});
  const [writeProgress, setWriteProgress] = useState(0);
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  React.useEffect(() => {
    const backAction = () => {
      if (isWriting) {
        // Prevent accidental back press during active write
        return true;
      }
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [isWriting, navigation]);

  const showAlert = (title, message, onConfirm = null) => {
    setAlertConfig({visible: true, title, message, onConfirm});
  };

  const hideAlert = () => {
    const callback = alertConfig.onConfirm;
    setAlertConfig(prev => ({...prev, visible: false, onConfirm: null}));
    if (callback) {
      callback();
    }
  };

  const textStringToAsciiArray = str => {
    return Array.from(str).map(char => char.charCodeAt(0));
  };

  const resolveCharacteristic = charUuidKey => {
    const targetPadded = charUuidKey.toLowerCase().padStart(4, '0');

    if (characteristics && characteristics.length > 0) {
      const match = characteristics.find(c => {
        const cUuid = (c.characteristic || '').toLowerCase();
        return (
          cUuid === targetPadded ||
          cUuid.endsWith(targetPadded) ||
          cUuid.includes(targetPadded)
        );
      });

      if (match) {
        return {
          serviceUuid: match.service,
          fullCharUuid: match.characteristic,
        };
      }
    }

    // Fallback: look for 1997 or first non-standard GATT service
    const customService =
      services.find(
        s => {
          const u = (s.uuid || '').toLowerCase();
          return u !== '1800' && u !== '1801' && u !== 'fe20';
        }
      )?.uuid || '1997';

    return {
      serviceUuid: customService,
      fullCharUuid: charUuidKey,
    };
  };

  const sendData = async () => {
    Keyboard.dismiss();

    if (!connectedDevice) {
      showAlert('Error', 'No connected device.');
      return;
    }

    const valuesToSend = {};

    // URL (0001–0003)
    const urlToUse = inputValues.url || '';
    if (urlToUse.trim().length > 0) {
      valuesToSend['0001'] = urlToUse.slice(0, 19);
      if (urlToUse.length > 19) valuesToSend['0002'] = urlToUse.slice(19, 38);
      if (urlToUse.length > 38) valuesToSend['0003'] = urlToUse.slice(38, 57);
    }

    // APN (0004–0005)
    const apnToUse = inputValues['0004'] || '';
    if (apnToUse.trim().length > 0) {
      valuesToSend['0004'] = apnToUse.slice(0, 19);
      if (apnToUse.length > 19) valuesToSend['0005'] = apnToUse.slice(19, 38);
    }

    // Single-key fields
    // For TMA: ['0006', '0007', '0008', '0009', '0010', '0014' (Emergency), '0015' (Speed)]
    // For TMB: ['0006', '0007', '0008', '0009', '0010', '0014' (Speed)]
    const singleKeys = isTMA
      ? ['0006', '0007', '0008', '0009', '0010', '0014', '0015']
      : ['0006', '0007', '0008', '0009', '0010', '0014'];

    singleKeys.forEach(key => {
      const val = inputValues[key];
      if (val !== undefined && val !== null && val.toString().trim() !== '') {
        valuesToSend[key] = val.toString();
      }
    });

    // Phone numbers (0011–0013)
    for (let i = 11; i <= 13; i++) {
      const key = `00${i}`;
      const val = inputValues[key];
      if (val !== undefined && val !== null && val.toString().trim() !== '') {
        valuesToSend[key] = val.toString();
      }
    }

    const entries = Object.entries(valuesToSend);
    const totalFields = entries.length;

    if (totalFields === 0) {
      showAlert('Notice', 'No parameter values entered to write.');
      return;
    }

    setIsWriting(true);
    let completed = 0;
    let successCount = 0;
    let failedCount = 0;
    setWriteStats({current: 0, total: totalFields});
    setWriteProgress(0);

    try {
      // Negotiate MTU on Android if needed
      if (Platform.OS === 'android') {
        try {
          await BleManager.requestMTU(connectedDevice, 247);
        } catch (mtuErr) {
          console.warn('MTU request warning:', mtuErr);
        }
      }

      for (const [charUuidKey, rawVal] of entries) {
        const {serviceUuid, fullCharUuid} = resolveCharacteristic(charUuidKey);
        const byteArray = textStringToAsciiArray(rawVal);
        let written = false;
        let attempts = 0;
        const maxRetries = 3;

        console.log(`Writing ${charUuidKey} -> Device: ${connectedDevice}, Service: ${serviceUuid}, Char: ${fullCharUuid}, Val: ${rawVal}`);

        while (!written && attempts < maxRetries) {
          attempts++;
          try {
            await BleManager.write(
              connectedDevice,
              serviceUuid,
              fullCharUuid,
              byteArray,
              byteArray.length || 20,
            );
            written = true;
            console.log(`✅ Wrote ${charUuidKey} on attempt ${attempts}`);
          } catch (err1) {
            try {
              await BleManager.writeWithoutResponse(
                connectedDevice,
                serviceUuid,
                fullCharUuid,
                byteArray,
                byteArray.length || 20,
              );
              written = true;
              console.log(`✅ Wrote ${charUuidKey} (without response) on attempt ${attempts}`);
            } catch (err2) {
              console.warn(`❌ Write attempt ${attempts} failed for ${charUuidKey}:`, err2);
              if (attempts < maxRetries) {
                await new Promise(r => setTimeout(r, 600));
              }
            }
          }
        }

        completed++;
        if (written) {
          successCount++;
        } else {
          failedCount++;
        }

        setWriteStats({current: completed, total: totalFields});
        setWriteProgress(Math.floor((completed / totalFields) * 100));
        await new Promise(r => setTimeout(r, 300));
      }
    } catch (generalErr) {
      console.error('General write error:', generalErr);
    } finally {
      setIsWriting(false);
    }

    if (successCount === 0) {
      showAlert(
        'Write Failed',
        'Could not send configuration parameters to the device. Please check Bluetooth connection.',
      );
    } else if (failedCount > 0) {
      showAlert(
        'Partial Success',
        `Successfully sent ${successCount} of ${totalFields} parameters (${failedCount} failed).`,
        () => {
          navigation.navigate('DeviceConnectedScreen', {
            device,
            deviceGroup,
            flow: 'write',
            showOTA,
            services,
            characteristics,
          });
        },
      );
    } else {
      showAlert(
        'Configuration Written',
        'Configuration parameters have been successfully sent to the device.',
        () => {
          navigation.navigate('DeviceConnectedScreen', {
            device,
            deviceGroup,
            flow: 'write',
            showOTA,
            services,
            characteristics,
          });
        },
      );
    }
  };

  const currentAdxlLabel =
    ADXL_OPTIONS.find(o => o.value === inputValues['0007'])?.label || '4 min';

  const currentFreqLabel =
    FREQ_OPTIONS.find(o => o.value === inputValues['0009'])?.label || '10 seconds';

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

        <Text style={styles.headerTitle}>Write Configuration</Text>
        <View style={{width: 30}} />
      </View>

      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[styles.formContent, {paddingBottom: 80}]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {/* Broker ID */}
          <Text style={styles.fieldHeader}>Broker ID</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Broker ID"
            placeholderTextColor="#888"
            value={inputValues.url}
            onChangeText={text =>
              setInputValues(prev => ({...prev, url: text}))
            }
          />

          {/* APN */}
          <Text style={styles.fieldHeader}>APN</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter APN"
            placeholderTextColor="#888"
            value={inputValues['0004']}
            onChangeText={text =>
              setInputValues(prev => ({...prev, '0004': text}))
            }
          />

          {/* Topic */}
          <Text style={styles.fieldHeader}>Topic</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Topic"
            placeholderTextColor="#888"
            value={inputValues['0006']}
            onChangeText={text =>
              setInputValues(prev => ({...prev, '0006': text}))
            }
          />

          {/* ADXL Sleep -> Dropdown */}
          <Text style={styles.fieldHeader}>ADXL Sleep</Text>
          <TouchableOpacity
            style={styles.dropdownSelector}
            onPress={() => setAdxlModalOpen(true)}>
            <Text style={styles.dropdownSelectorText}>{currentAdxlLabel}</Text>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>

          {/* Port */}
          <Text style={styles.fieldHeader}>Port</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Port"
            placeholderTextColor="#888"
            keyboardType="numeric"
            value={inputValues['0008']}
            onChangeText={text =>
              setInputValues(prev => ({...prev, '0008': text}))
            }
          />

          {/* Frequency -> Dropdown */}
          <Text style={styles.fieldHeader}>Frequency</Text>
          <TouchableOpacity
            style={styles.dropdownSelector}
            onPress={() => setFreqModalOpen(true)}>
            <Text style={styles.dropdownSelectorText}>{currentFreqLabel}</Text>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>

          {/* Deep Sleep */}
          <Text style={styles.fieldHeader}>Deep Sleep</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Deep Sleep (Sleep Iterations)"
            placeholderTextColor="#888"
            keyboardType="numeric"
            value={inputValues['0010']}
            onChangeText={text =>
              setInputValues(prev => ({...prev, '0010': text}))
            }
          />

          {/* Phone Numbers (0011, 0012, 0013) */}
          {[
            {label: 'Number 1', key: '0011'},
            {label: 'Number 2', key: '0012'},
            {label: 'Number 3', key: '0013'},
          ].map(({label, key}) => (
            <View key={key}>
              <Text style={styles.fieldHeader}>{label}</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter phone number"
                placeholderTextColor="#888"
                keyboardType="phone-pad"
                value={inputValues[key]}
                onChangeText={text =>
                  setInputValues(prev => ({...prev, [key]: text}))
                }
              />
            </View>
          ))}

          {/* Emergency Number -> Included ONLY for TMA Devices (0014) */}
          {isTMA && (
            <View>
              <Text style={styles.fieldHeader}>Emergency Number</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter Emergency Number"
                placeholderTextColor="#888"
                keyboardType="phone-pad"
                value={inputValues['0014']}
                onChangeText={text =>
                  setInputValues(prev => ({...prev, '0014': text}))
                }
              />
            </View>
          )}

          {/* Speed -> 0015 for TMA, 0014 for TMB */}
          <Text style={styles.fieldHeader}>Speed</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Speed"
            placeholderTextColor="#888"
            keyboardType="numeric"
            value={inputValues[speedKey]}
            onChangeText={text =>
              setInputValues(prev => ({...prev, [speedKey]: text}))
            }
          />

          <TouchableOpacity
            style={styles.sendButton}
            onPress={sendData}
            disabled={isWriting}>
            <Text style={styles.sendButtonText}>Send Data</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ADXL Sleep Dropdown Modal */}
      <Modal visible={adxlModalOpen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setAdxlModalOpen(false)}>
          <View style={styles.dropdownModalContent}>
            <Text style={styles.dropdownModalTitle}>Select ADXL Sleep</Text>
            {ADXL_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.dropdownOption,
                  inputValues['0007'] === opt.value && styles.dropdownOptionSelected,
                ]}
                onPress={() => {
                  setInputValues(prev => ({...prev, '0007': opt.value}));
                  setAdxlModalOpen(false);
                }}>
                <Text
                  style={[
                    styles.dropdownOptionText,
                    inputValues['0007'] === opt.value && styles.dropdownOptionTextSelected,
                  ]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Frequency Dropdown Modal */}
      <Modal visible={freqModalOpen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setFreqModalOpen(false)}>
          <View style={styles.dropdownModalContent}>
            <Text style={styles.dropdownModalTitle}>Select Frequency</Text>
            {FREQ_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.dropdownOption,
                  inputValues['0009'] === opt.value && styles.dropdownOptionSelected,
                ]}
                onPress={() => {
                  setInputValues(prev => ({...prev, '0009': opt.value}));
                  setFreqModalOpen(false);
                }}>
                <Text
                  style={[
                    styles.dropdownOptionText,
                    inputValues['0009'] === opt.value && styles.dropdownOptionTextSelected,
                  ]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Progress Modal */}
      <Modal visible={isWriting} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.progressContainer}>
            <Text style={styles.progressTitle}>Writing Configuration...</Text>
            <ActivityIndicator size="large" color="#000865" style={{marginVertical: 16}} />
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, {width: `${writeProgress}%`}]} />
            </View>
            <Text style={styles.progressStatsText}>
              {writeStats.current} / {writeStats.total} parameters sent ({writeProgress}%)
            </Text>
          </View>
        </View>
      </Modal>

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
  formContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  fieldHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000865',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#000865',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#000865',
    backgroundColor: '#ffffff',
  },
  sendButton: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 40,
  },
  sendButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  progressContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    alignItems: 'center',
    borderColor: '#000865',
    borderWidth: 1.5,
  },
  progressTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000865',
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
  progressStatsText: {
    fontSize: 13,
    color: '#555555',
    fontWeight: '600',
    marginTop: 12,
  },
  dropdownSelector: {
    borderWidth: 1.5,
    borderColor: '#000865',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
  },
  dropdownSelectorText: {
    fontSize: 15,
    color: '#000865',
    fontWeight: '500',
  },
  dropdownArrow: {
    fontSize: 12,
    color: '#000865',
  },
  dropdownModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    width: '85%',
    borderColor: '#000865',
    borderWidth: 1.5,
  },
  dropdownModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 16,
    textAlign: 'center',
  },
  dropdownOption: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginVertical: 4,
    backgroundColor: '#F2F5FF',
  },
  dropdownOptionSelected: {
    backgroundColor: '#000865',
  },
  dropdownOptionText: {
    fontSize: 16,
    color: '#000865',
    fontWeight: '500',
  },
  dropdownOptionTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});

export default WriteConfigurationScreen;
