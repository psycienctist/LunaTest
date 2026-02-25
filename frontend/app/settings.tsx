import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

interface Settings {
  useDeviceLocation: boolean;
  manualLatitude: string;
  manualLongitude: string;
  notificationsEnabled: boolean;
  darkMode: boolean;
}

export default function Settings() {
  const [settings, setSettings] = useState<Settings>({
    useDeviceLocation: true,
    manualLatitude: '37.7749',
    manualLongitude: '-122.4194',
    notificationsEnabled: false,
    darkMode: true,
  });

  const [locationPermission, setLocationPermission] = useState<string>('unknown');

  useEffect(() => {
    loadSettings();
    checkLocationPermission();
  }, []);

  const loadSettings = async () => {
    try {
      const savedSettings = await AsyncStorage.getItem('luna_tick_settings');
      if (savedSettings) {
        setSettings(JSON.parse(savedSettings));
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const saveSettings = async (newSettings: Settings) => {
    try {
      await AsyncStorage.setItem('luna_tick_settings', JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save settings');
    }
  };

  const checkLocationPermission = async () => {
    const { status } = await Location.getForegroundPermissionsAsync();
    setLocationPermission(status);
  };

  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setLocationPermission(status);
    if (status === 'granted') {
      Alert.alert('Success', 'Location permission granted');
    }
  };

  const toggleUseDeviceLocation = async (value: boolean) => {
    if (value && locationPermission !== 'granted') {
      await requestLocationPermission();
    }
    saveSettings({ ...settings, useDeviceLocation: value });
  };

  const updateManualLocation = () => {
    const lat = parseFloat(settings.manualLatitude);
    const lon = parseFloat(settings.manualLongitude);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      Alert.alert('Invalid Latitude', 'Latitude must be between -90 and 90');
      return;
    }

    if (isNaN(lon) || lon < -180 || lon > 180) {
      Alert.alert('Invalid Longitude', 'Longitude must be between -180 and 180');
      return;
    }

    Alert.alert('Success', 'Manual location updated');
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Location Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Use Device Location</Text>
              <Text style={styles.settingDescription}>
                Automatically detect your location
              </Text>
            </View>
            <Switch
              value={settings.useDeviceLocation}
              onValueChange={toggleUseDeviceLocation}
              trackColor={{ false: '#3a3a3a', true: '#6b5b95' }}
              thumbColor={settings.useDeviceLocation ? '#c0c0c0' : '#8a8a8a'}
            />
          </View>

          {locationPermission !== 'granted' && (
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={requestLocationPermission}
            >
              <Ionicons name="location-outline" size={20} color="#c0c0c0" />
              <Text style={styles.permissionButtonText}>Grant Location Permission</Text>
            </TouchableOpacity>
          )}

          {!settings.useDeviceLocation && (
            <View style={styles.manualLocationContainer}>
              <Text style={styles.inputLabel}>Manual Location</Text>
              
              <View style={styles.inputRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputSubLabel}>Latitude</Text>
                  <TextInput
                    style={styles.input}
                    value={settings.manualLatitude}
                    onChangeText={(text) =>
                      setSettings({ ...settings, manualLatitude: text })
                    }
                    keyboardType="numeric"
                    placeholder="37.7749"
                    placeholderTextColor="#6b5b95"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputSubLabel}>Longitude</Text>
                  <TextInput
                    style={styles.input}
                    value={settings.manualLongitude}
                    onChangeText={(text) =>
                      setSettings({ ...settings, manualLongitude: text })
                    }
                    keyboardType="numeric"
                    placeholder="-122.4194"
                    placeholderTextColor="#6b5b95"
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.updateButton}
                onPress={updateManualLocation}
              >
                <Text style={styles.updateButtonText}>Update Location</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Moon Phase Alerts</Text>
              <Text style={styles.settingDescription}>
                Get notified about new moon phases
              </Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(value) =>
                saveSettings({ ...settings, notificationsEnabled: value })
              }
              trackColor={{ false: '#3a3a3a', true: '#6b5b95' }}
              thumbColor={settings.notificationsEnabled ? '#c0c0c0' : '#8a8a8a'}
            />
          </View>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Dark Mode</Text>
              <Text style={styles.settingDescription}>
                Celestial theme (always enabled)
              </Text>
            </View>
            <Switch
              value={settings.darkMode}
              disabled={true}
              trackColor={{ false: '#3a3a3a', true: '#6b5b95' }}
              thumbColor={'#c0c0c0'}
            />
          </View>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>

          <View style={styles.aboutCard}>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>App Version</Text>
              <Text style={styles.aboutValue}>1.0.0</Text>
            </View>

            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>Lunar Cycle</Text>
              <Text style={styles.aboutValue}>29.53 days</Text>
            </View>

            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>Data Source</Text>
              <Text style={styles.aboutValue}>Astronomical Calculations</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>Luna Tick • Moon Phase Tracker</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a1128',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#c0c0c0',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(107, 91, 149, 0.15)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    marginBottom: 12,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: '#8a8a8a',
  },
  permissionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(107, 91, 149, 0.3)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6b5b95',
    marginTop: 8,
    gap: 8,
  },
  permissionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#c0c0c0',
  },
  manualLocationContainer: {
    marginTop: 16,
    padding: 16,
    backgroundColor: 'rgba(107, 91, 149, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#c0c0c0',
    marginBottom: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  inputGroup: {
    flex: 1,
  },
  inputSubLabel: {
    fontSize: 12,
    color: '#8a8a8a',
    marginBottom: 6,
  },
  input: {
    backgroundColor: 'rgba(10, 17, 40, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.3)',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#ffffff',
  },
  updateButton: {
    backgroundColor: '#6b5b95',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  updateButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  aboutCard: {
    backgroundColor: 'rgba(107, 91, 149, 0.15)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 192, 0.2)',
    padding: 16,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(192, 192, 192, 0.1)',
  },
  aboutLabel: {
    fontSize: 14,
    color: '#8a8a8a',
  },
  aboutValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#c0c0c0',
  },
  footer: {
    fontSize: 12,
    color: '#6b5b95',
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 24,
    letterSpacing: 2,
  },
});