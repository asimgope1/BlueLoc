import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Modal,
  Platform,
  BackHandler,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import RNFS from 'react-native-fs';
import BleManager from 'react-native-ble-manager';
import {Buffer} from 'buffer';
import DocumentPicker, {
  DocumentPickerResponse,
  pick,
} from '@react-native-documents/picker';
import CustomAlertModal from '../components/CustomAlertModal';

const SERVICE_UUID = '0000fe20-cc7a-482a-984a-7f2ed5b3e58f';
const UUID_BASE_ADDR = '0000fe22-8e22-4541-9d4c-21edae82ed19';
const UUID_CONFIRM = '0000fe23-8e22-4541-9d4c-21edae82ed19';
const UUID_RAW_DATA = '0000fe24-8e22-4541-9d4c-21edae82ed19';
const CHUNK_SIZE = 240;

const OTAUpdateScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const device = route?.params?.device || {};
  const deviceId = device.id;

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [bytesUploaded, setBytesUploaded] = useState(0);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  React.useEffect(() => {
    const backAction = () => {
      if (uploading) {
        // Guard against accidental back press during binary firmware upload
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
  }, [uploading, navigation]);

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

  const formatFileSize = bytes => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const buildBaseAddressPayload = (action, address, sectors) => {
    const buffer = Buffer.alloc(5);
    buffer.writeUInt8(action, 0);
    buffer.writeUIntBE(address >> 0, 1, 3);
    buffer.writeUInt8(sectors, 4);
    return buffer;
  };

  // Wait for 0x02 confirmation indication from device
  const waitForConfirmation = targetDeviceId => {
    return new Promise((resolve, reject) => {
      const listener = BleManager.addListener(
        'BleManagerDidUpdateValueForCharacteristic',
        ({value, characteristic, peripheral}) => {
          if (
            peripheral?.toLowerCase() === targetDeviceId?.toLowerCase() &&
            characteristic?.toLowerCase() === UUID_CONFIRM.toLowerCase()
          ) {
            const [status] = value;
            resolve(status);
            listener.remove();
          }
        },
      );

      // 6-second timeout if hardware does not reply
      setTimeout(() => {
        listener.remove();
        reject(new Error('Device timed out waiting for OTA start confirmation.'));
      }, 6000);
    });
  };

  const handleChooseFile = async () => {
    try {
      const [res]: DocumentPickerResponse[] = await pick({
        copyTo: 'documentDirectory',
        type: ['application/octet-stream'],
      });

      if (
        !res.name ||
        (!res.name.endsWith('.bin') && !res.name.endsWith('.hex'))
      ) {
        showAlert(
          'Invalid file',
          'Please select a .bin or .hex firmware file.',
        );
        return;
      }

      let filePath = res.uri;
      if (Platform.OS === 'android' && filePath.startsWith('content://')) {
        const destPath = `${RNFS.DocumentDirectoryPath}/${res.name}`;
        await RNFS.copyFile(filePath, destPath);
        filePath = destPath;
      }

      const exists = await RNFS.exists(filePath);
      if (!exists) {
        showAlert('File Error', 'Selected file could not be accessed.');
        return;
      }

      const base64String = await RNFS.readFile(filePath, 'base64');
      const buffer = Buffer.from(base64String, 'base64');

      const fileSize = buffer.length;
      const sectorSize = 8192; // 8KB sectors
      const sectorsNeeded = Math.ceil(fileSize / sectorSize) + 4;

      setSelectedFile({
        name: res.name,
        uri: filePath,
        size: fileSize,
        buffer,
        sectors: sectorsNeeded,
      });
    } catch (err) {
      if (!DocumentPicker.isCancel(err)) {
        console.warn('Document picker error:', err);
        showAlert('Error', 'Failed to load firmware file.');
      }
    }
  };

  const handleStartUpload = async () => {
    if (!selectedFile || !deviceId) {
      showAlert('Error', 'Please choose a valid firmware file first.');
      return;
    }

    const firmwareBuffer = selectedFile.buffer;

    try {
      setUploading(true);
      setBytesUploaded(0);
      setUploadProgress(0);

      // Request MTU to allow 240 byte chunks cleanly
      if (Platform.OS === 'android') {
        try {
          await BleManager.requestMTU(deviceId, 247);
        } catch (mtuErr) {
          console.warn('MTU request failed:', mtuErr);
        }
      }

      console.log('🔔 Step 1: Subscribing to CONFIRM characteristic (0xFE23)...');
      try {
        await BleManager.startNotification(deviceId, SERVICE_UUID, UUID_CONFIRM);
      } catch (notifErr) {
        console.warn('⚠️ Could not start confirm notification:', notifErr);
      }

      console.log('🚀 Step 2: Sending Base Address start payload (0x02, 0x080000, 0) to 0xFE22...');
      const baseAddrPayload = buildBaseAddressPayload(0x02, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(baseAddrPayload),
      );

      console.log('⏳ Step 3: Waiting for flash erase / device confirmation...');
      try {
        const confirmStatus = await waitForConfirmation(deviceId);
        console.log('📩 Device confirmation response:', confirmStatus);
      } catch (confirmErr) {
        console.warn('⚠️ Confirm wait timed out, proceeding with stream:', confirmErr.message);
      }

      // Small delay after flash erase window
      await new Promise(resolve => setTimeout(resolve, 500));

      console.log('📦 Step 4: Streaming firmware chunks to RAW_DATA (0xFE24)...');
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
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      console.log('🏁 Step 5: Sending EOF (0x06) to 0xFE22...');
      const eofPayload = buildBaseAddressPayload(0x06, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(eofPayload),
      );
      await new Promise(resolve => setTimeout(resolve, 200));

      console.log('✅ Step 6: Sending Finish (0x07) to 0xFE22...');
      const finishPayload = buildBaseAddressPayload(0x07, 0x080000, 0);
      await BleManager.writeWithoutResponse(
        deviceId,
        SERVICE_UUID,
        UUID_BASE_ADDR,
        Array.from(finishPayload),
      );

      setUploading(false);
      setUpdateSuccess(true);
    } catch (error) {
      setUploading(false);
      console.error('❌ OTA Upload Failed:', error);
      showAlert('Upload Failed', error.message || 'Firmware transmission failed.');
    }
  };

  const handleSuccessOk = async () => {
    setUpdateSuccess(false);
    try {
      await BleManager.disconnect(deviceId);
    } catch (e) {}
    navigation.navigate('BLEScanner', {
      title: 'Search Bluetooth Device',
      deviceGroup: 'TMA',
      flow: 'ota',
      showOTA: true,
    });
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

        <Text style={styles.headerTitle}>
          {uploading ? 'Uploading...' : updateSuccess ? 'Update Successful' : 'OTA Update'}
        </Text>
        <View style={{width: 30}} />
      </View>

      {uploading ? (
        /* Uploading Screen matching wireframe */
        <View style={styles.content}>
          <View style={styles.cloudCircle}>
            <Text style={styles.cloudIcon}>☁</Text>
          </View>

          <Text style={styles.uploadingTitle}>Uploading...</Text>
          <Text style={styles.uploadingSubtitle}>
            Please do not disconnect the device.
          </Text>

          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, {width: `${uploadProgress}%`}]} />
          </View>
          <Text style={styles.progressPercentText}>{uploadProgress}%</Text>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setUploading(false)}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* OTA File Select Screen matching wireframe */
        <View style={styles.content}>
          <View style={styles.cloudCircle}>
            <Text style={styles.cloudIcon}>☁</Text>
          </View>

          <Text style={styles.selectFileTitle}>Select Firmware File</Text>

          <TouchableOpacity
            style={styles.chooseFileButton}
            onPress={handleChooseFile}>
            <Text style={styles.chooseFileText}>Choose File</Text>
          </TouchableOpacity>

          <Text style={styles.fileSelectedText}>
            {selectedFile ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})` : 'No file selected,'}
          </Text>

          <TouchableOpacity
            style={[styles.uploadButton, !selectedFile && styles.disabledButton]}
            disabled={!selectedFile}
            onPress={handleStartUpload}>
            <Text style={styles.uploadButtonText}>Upload</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Success Modal matching wireframe */}
      <Modal visible={updateSuccess} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.successContainer}>
            <View style={styles.greenCheckCircle}>
              <Text style={styles.greenCheckMark}>✓</Text>
            </View>

            <Text style={styles.successTitle}>Update Successful</Text>
            <Text style={styles.successSubtitle}>
              OTA update completed successfully.
            </Text>

            <TouchableOpacity
              style={styles.okButton}
              onPress={handleSuccessOk}>
              <Text style={styles.okButtonText}>OK</Text>
            </TouchableOpacity>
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
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  cloudCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#000865',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  cloudIcon: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: 'bold',
  },
  selectFileTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 20,
  },
  chooseFileButton: {
    backgroundColor: '#000865',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginBottom: 12,
  },
  chooseFileText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  fileSelectedText: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 32,
    textAlign: 'center',
  },
  uploadButton: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    borderRadius: 14,
    width: '90%',
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  uploadButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  uploadingTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 8,
  },
  uploadingSubtitle: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 32,
    textAlign: 'center',
  },
  progressBarTrack: {
    width: '90%',
    height: 12,
    backgroundColor: '#EBF3FF',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#000865',
    borderRadius: 6,
  },
  progressPercentText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 32,
  },
  cancelButton: {
    backgroundColor: '#000865',
    paddingVertical: 14,
    borderRadius: 14,
    width: '90%',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  successContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 28,
    width: '90%',
    alignItems: 'center',
  },
  greenCheckCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#28a745',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  greenCheckMark: {
    color: '#ffffff',
    fontSize: 40,
    fontWeight: 'bold',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 14,
    color: '#555555',
    textAlign: 'center',
    marginBottom: 28,
  },
  okButton: {
    backgroundColor: '#000865',
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  okButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default OTAUpdateScreen;
