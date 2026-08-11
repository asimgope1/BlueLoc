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
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import BleManager from 'react-native-ble-manager';
import CustomAlertModal from './CustomAlertModal';

const WriteConfigurationScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const device = route?.params?.device || {};
  const deviceGroup = route?.params?.deviceGroup || 'TMB';
  const showOTA = route?.params?.showOTA ?? false;
  const isTMA = deviceGroup === 'TMA' || showOTA;

  const connectedDevice = device.id;

  const [inputValues, setInputValues] = useState({
    url: '',
    '0004': '',
    '0005': '',
    '0006': '',
    '0007': '',
    '0008': '',
    '0009': '10',
    '0010': '',
    '0011': '',
    '0012': '',
    '0013': '',
    '0014': '',
    '0015': '',
  });

  const [freqValue, setFreqValue] = useState(10);
  const [freqDropdownOpen, setFreqDropdownOpen] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [writeStats, setWriteStats] = useState({current: 0, total: 0});
  const [writeProgress, setWriteProgress] = useState(0);
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
  });

  const showAlert = (title, message) => {
    setAlertConfig({visible: true, title, message});
  };

  const hideAlert = () => {
    setAlertConfig(prev => ({...prev, visible: false}));
  };

  const textStringToAsciiArray = str => {
    return Array.from(str).map(char => char.charCodeAt(0));
  };

  const sendData = async () => {
    if (!connectedDevice) {
      showAlert('Error', 'No connected device.');
      return;
    }

    setIsWriting(true);
    const valuesToSend = {};

    // URL (0001–0003)
    const urlToUse = inputValues.url || '';
    if (urlToUse.trim().length > 0) {
      valuesToSend['0001'] = urlToUse.slice(0, 19);
      if (urlToUse.length > 19) valuesToSend['0002'] = urlToUse.slice(19, 38);
      if (urlToUse.length > 38) valuesToSend['0003'] = urlToUse.slice(38, 57);
    }

    // APN (0004–0005)
    const apnInput = (inputValues['0004'] || '') + (inputValues['0005'] || '');
    if (apnInput.trim().length > 0) {
      valuesToSend['0004'] = apnInput.slice(0, 19);
      if (apnInput.length > 19) valuesToSend['0005'] = apnInput.slice(19, 38);
    }

    // Single-key fields (0014 Emergency Number included ONLY for TMA)
    const singleKeys = isTMA
      ? ['0006', '0007', '0008', '0009', '0010', '0014', '0015']
      : ['0006', '0007', '0008', '0009', '0010', '0015'];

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
      setIsWriting(false);
      showAlert('Notice', 'No parameter values entered to write.');
      return;
    }

    let completed = 0;
    setWriteStats({current: 0, total: totalFields});
    setWriteProgress(0);

    for (const [charUuid, rawVal] of entries) {
      try {
        const fullCharUuid = `0000${charUuid}-8e22-4541-9d4c-21edae82ed19`;
        const serviceUuid = '0000fe20-cc7a-482a-984a-7f2ed5b3e58f';
        const byteArray = textStringToAsciiArray(rawVal);

        await BleManager.write(
          connectedDevice,
          serviceUuid,
          fullCharUuid,
          byteArray,
          512,
        );

        completed++;
        setWriteStats({current: completed, total: totalFields});
        setWriteProgress(Math.floor((completed / totalFields) * 100));
        await new Promise(r => setTimeout(r, 60));
      } catch (err) {
        console.warn(`Error writing ${charUuid}:`, err);
      }
    }

    setIsWriting(false);
    showAlert(
      'Configuration Written',
      'Configuration parameters have been successfully sent to the device.',
    );
  };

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

      <ScrollView contentContainerStyle={styles.formContent}>
        {/* Broker ID */}
        <Text style={styles.fieldHeader}>Broker ID</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter Broker ID"
          placeholderTextColor="#888"
          value={inputValues.url}
          onChangeText={text => setInputValues(prev => ({...prev, url: text}))}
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

        {/* ADXL Sleep Time */}
        <Text style={styles.fieldHeader}>ADXL Sleep Time (seconds)</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter ADXL Sleep Time"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={inputValues['0007']}
          onChangeText={text =>
            setInputValues(prev => ({...prev, '0007': text}))
          }
        />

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

        {/* Frequency */}
        <Text style={styles.fieldHeader}>Frequency (seconds)</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter Frequency"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={inputValues['0009']}
          onChangeText={text =>
            setInputValues(prev => ({...prev, '0009': text}))
          }
        />

        {/* Deep Sleep */}
        <Text style={styles.fieldHeader}>Deep Sleep</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter Deep Sleep"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={inputValues['0010']}
          onChangeText={text =>
            setInputValues(prev => ({...prev, '0010': text}))
          }
        />

        {/* Number 1, Number 2, Number 3 */}
        {[
          {label: 'Number 1', key: '0011'},
          {label: 'Number 2', key: '0012'},
          {label: 'Number 3', key: '0013'},
        ].map(({label, key}) => (
          <View key={key}>
            <Text style={styles.fieldHeader}>{label}</Text>
            <TextInput
              style={styles.input}
              placeholder={`Enter ${label}`}
              placeholderTextColor="#888"
              keyboardType="phone-pad"
              value={inputValues[key]}
              onChangeText={text =>
                setInputValues(prev => ({...prev, [key]: text}))
              }
            />
          </View>
        ))}

        {/* Emergency Number -> Included ONLY for TMA Devices */}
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

        {/* Speed */}
        <Text style={styles.fieldHeader}>Speed</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter Speed"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={inputValues['0015']}
          onChangeText={text =>
            setInputValues(prev => ({...prev, '0015': text}))
          }
        />

        <TouchableOpacity
          style={styles.sendButton}
          onPress={sendData}
          disabled={isWriting}>
          <Text style={styles.sendButtonText}>Send Data</Text>
        </TouchableOpacity>
      </ScrollView>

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
});

export default WriteConfigurationScreen;
