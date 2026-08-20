import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';

const CustomAlertModal = ({
  visible,
  title,
  message,
  buttons = [{ text: 'OK', onPress: () => {} }],
  onClose,
}) => {
  if (!visible) return null;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.alertCard}>
          <View style={styles.contentRow}>
            {/* Circular Icon Badge */}
            <View style={styles.iconBadge}>
              <Image
                source={require('../assets/images/bluetooth.png')}
                style={styles.badgeIcon}
                resizeMode="contain"
              />
            </View>

            {/* Text Content */}
            <View style={styles.textContainer}>
              <Text style={styles.titleText}>{title}</Text>
              {message ? <Text style={styles.messageText}>{message}</Text> : null}
            </View>
          </View>

          {/* Right-aligned Buttons */}
          <View style={styles.buttonRow}>
            {buttons.map((btn, index) => (
              <TouchableOpacity
                key={index}
                style={styles.actionButton}
                onPress={() => {
                  if (btn.onPress) btn.onPress();
                  if (onClose) onClose();
                }}>
                <Text
                  style={[
                    styles.actionButtonText,
                    btn.style === 'cancel' && styles.cancelButtonText,
                  ]}>
                  {btn.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  alertCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    width: '88%',
    maxWidth: 340,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EBF3FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    marginTop: 2,
  },
  badgeIcon: {
    width: 24,
    height: 24,
    tintColor: '#000865',
  },
  textContainer: {
    flex: 1,
  },
  titleText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: '#555555',
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 20,
  },
  actionButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginLeft: 12,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#000865',
  },
  cancelButtonText: {
    color: '#777777',
    fontWeight: '600',
  },
});

export default CustomAlertModal;
